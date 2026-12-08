#!/bin/bash
# Open the read-only class sample. Reuses the class Python environment and local model.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
py="$HOME/Library/Application Support/Pig City Class Demo/venv/bin/python"
if [[ ! -x "$py" ]]; then
  py="${VIRTUAL_ENV:+$VIRTUAL_ENV/bin/python}"
  py="${py:-$(command -v python3)}"
fi
if ! "$py" -c 'import streamlit, plotly, pandas, sqlalchemy, requests' 2>/dev/null; then
  echo "Install the city_manager requirements in a Python environment, activate it and run this launcher again."
  exit 1
fi

export OLLAMA_HOST=127.0.0.1:11434 OLLAMA_URL=http://127.0.0.1:11434
export LLM_PROVIDER=ollama LLM_MODEL=qwen2.5:3b LLM_TIMEOUT_SECONDS=60
ollama_pid=''
cleanup() {
  if [[ -n "$ollama_pid" ]]; then kill "$ollama_pid" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
if command -v ollama >/dev/null; then
  if ! curl --max-time 2 -fsS "$OLLAMA_URL/api/tags" >/dev/null 2>&1; then
    ollama serve &
    ollama_pid=$!
    for ((i=0;i<15;i++)); do
      curl --max-time 2 -fsS "$OLLAMA_URL/api/tags" >/dev/null 2>&1 && break
      kill -0 "$ollama_pid" 2>/dev/null || break
      sleep 1
    done
  fi
  if ! ollama show "$LLM_MODEL" >/dev/null 2>&1; then
    echo "The charts are available. To enable the briefing, install the local model with: ollama pull $LLM_MODEL"
    export LLM_PROVIDER=''
  fi
else
  echo "The charts are available. Install Ollama and pull qwen2.5:3b to enable the local briefing."
  export LLM_PROVIDER=''
fi
"$py" -m streamlit run business_review_demo.py --server.address=127.0.0.1 --server.headless=false --browser.serverAddress=localhost
