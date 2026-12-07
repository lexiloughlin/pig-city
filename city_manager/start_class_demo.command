#!/bin/bash
# Start a fresh, disposable class town. Run from Finder or Terminal on macOS.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
project_dir=$(pwd)
demo_root="$HOME/Library/Application Support/Pig City Class Demo"
mkdir -p "$demo_root"
command -v brew >/dev/null || export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v brew >/dev/null || { echo "Homebrew is required to install MySQL and Ollama."; exit 1; }
for formula in mysql@8.4 ollama python@3.12; do
  if ! brew list --versions "$formula" >/dev/null; then brew install "$formula"; fi
done
mysql_bin="$(brew --prefix mysql@8.4)/bin"
python_bin="$(brew --prefix python@3.12)/bin/python3.12"
"$python_bin" -m venv "$demo_root/venv"
py="$demo_root/venv/bin/python"
"$py" -m pip install -r requirements.txt
export OLLAMA_HOST=127.0.0.1:11434 OLLAMA_URL=http://127.0.0.1:11434
ollama_pid=''
mysql_pid=''
cleanup() {
  if [[ -n "$mysql_pid" ]]; then kill "$mysql_pid" 2>/dev/null || true; wait "$mysql_pid" 2>/dev/null || true; fi
  if [[ -n "$ollama_pid" ]]; then kill "$ollama_pid" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
if ! curl -fsS "$OLLAMA_URL/api/tags" >/dev/null 2>&1; then
  ollama serve >"$demo_root/ollama.log" 2>&1 &
  ollama_pid=$!
  for ((i=0;i<40;i++)); do curl -fsS "$OLLAMA_URL/api/tags" >/dev/null 2>&1 && break; sleep 1; done
fi
export LLM_PROVIDER=ollama LLM_MODEL=qwen2.5:3b LLM_TIMEOUT_SECONDS=180 EMBEDDINGS=hashing
ollama pull "$LLM_MODEL"
run_dir=$(mktemp -d "$demo_root/run.XXXXXXXX")
socket_dir=$(mktemp -d /tmp/pig-city-class.XXXXXXXX)
socket="$socket_dir/mysql.sock"
export DB_HOST=127.0.0.1 DB_PORT=33317 DB_USER=root DB_NAME=pig_city
export CHAT_DB_USER=pig_chat_ro CHROMA_DIR="$run_dir/chroma" KNOWLEDGE_DIR="$project_dir/../knowledge_base"
DB_PASSWORD=$(openssl rand -hex 24)
CHAT_DB_PASSWORD=$(openssl rand -hex 24)
export DB_PASSWORD CHAT_DB_PASSWORD
"$mysql_bin/mysqld" --no-defaults --initialize-insecure --datadir="$run_dir/data" >"$run_dir/init.log" 2>&1
printf "ALTER USER 'root'@'localhost' IDENTIFIED BY '%s';\n" "$DB_PASSWORD" >"$run_dir/bootstrap.sql"
"$mysql_bin/mysqld" --no-defaults --datadir="$run_dir/data" --socket="$socket" --port="$DB_PORT" --bind-address=127.0.0.1 --mysqlx=OFF --init-file="$run_dir/bootstrap.sql" >"$run_dir/mysql.log" 2>&1 &
mysql_pid=$!
mysql_local() { MYSQL_PWD="$DB_PASSWORD" "$mysql_bin/mysql" --no-defaults --protocol=socket --socket="$socket" -uroot "$@"; }
for ((i=0;i<60;i++)); do
  kill -0 "$mysql_pid" 2>/dev/null || { cat "$run_dir/mysql.log"; exit 1; }
  mysql_local -e "SELECT 1" >/dev/null 2>&1 && break
  sleep 1
done
mysql_local -e "SELECT 1" >/dev/null
rm "$run_dir/bootstrap.sql"
for schema in ../academic/mysql/0*.sql; do mysql_local < "$schema"; done
printf "ALTER USER 'pig_chat_ro'@'localhost' IDENTIFIED BY '%s' ACCOUNT UNLOCK;\n" "$CHAT_DB_PASSWORD" | mysql_local
"$py" - <<'PY'
import secrets
from sqlalchemy import text
from core import auth, db, rag
email = "mayor@pigcity.example"
password = secrets.token_urlsafe(12)
with db.app_engine().begin() as conn:
    conn.execute(text("UPDATE players SET password_hash=:h WHERE email=:e"), {"h": auth.hash_password(password), "e": email})
user = auth.sign_in(email, password)
report = rag.ingest(user)
print(f"Indexed {report.passages} passages. Sign in with {email} and password {password}", flush=True)
PY
"$py" -m streamlit run app.py --server.address=127.0.0.1
