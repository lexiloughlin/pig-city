"""Tests run against a throwaway MySQL database (pig_city_test). They never touch pig_city.

Needs a local MySQL 8 and the mysql command-line client. Connection for setup comes from
TEST_DB_HOST / TEST_DB_PORT / TEST_DB_USER / TEST_DB_PASSWORD (defaults: localhost, 3306, root, empty).
"""
import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
SQL_DIR = ROOT.parent / "academic" / "mysql"
CHAT_PASSWORD = secrets.token_urlsafe(18)

os.environ.update({
    "DB_HOST": os.getenv("TEST_DB_HOST", "localhost"), "DB_PORT": os.getenv("TEST_DB_PORT", "3306"),
    "DB_USER": os.getenv("TEST_DB_USER", "root"), "DB_PASSWORD": os.getenv("TEST_DB_PASSWORD", ""),
    "DB_NAME": "pig_city_test", "CHAT_DB_USER": "pig_chat_test", "CHAT_DB_PASSWORD": CHAT_PASSWORD,
    "LLM_PROVIDER": "openai", "LLM_MODEL": "test-model", "OPENAI_API_KEY": "test-key-not-real",
    "CHAT_REQUESTS_PER_MINUTE": "5", "CHAT_MAX_ROWS": "10",
    # RAG tests use the offline word-hashing embeddings and need no model download or API key.
    "EMBEDDINGS": "hashing",
})

import pytest  # noqa: E402


def _mysql(sql: str) -> None:
    cmd = ["mysql", "-h", os.environ["DB_HOST"], "-P", os.environ["DB_PORT"], "-u", os.environ["DB_USER"], "--default-character-set=utf8mb4"]
    env = dict(os.environ, MYSQL_PWD=os.environ["DB_PASSWORD"])
    done = subprocess.run(cmd, input=sql.encode(), env=env, capture_output=True)
    if done.returncode:
        raise RuntimeError(done.stderr.decode()[:500])


def build_database() -> None:
    _mysql("DROP DATABASE IF EXISTS pig_city_test; CREATE DATABASE pig_city_test CHARACTER SET utf8mb4;")
    for name in ("01_schema.sql", "02_seed.sql", "03_views_and_roles.sql", "05_mayor_turns.sql"):
        _mysql("USE pig_city_test;\n" + (SQL_DIR / name).read_text(encoding="utf-8").replace("pig_city", "pig_city_test"))
    views = [line.split("VIEW ")[1].split(" ")[0] for line in (SQL_DIR / "03_views_and_roles.sql").read_text().splitlines() if line.startswith("CREATE OR REPLACE VIEW")]
    _mysql("DROP USER IF EXISTS 'pig_chat_test'@'localhost'; CREATE USER 'pig_chat_test'@'localhost' IDENTIFIED BY '%s';" % CHAT_PASSWORD
           + "".join(f"GRANT SELECT ON pig_city_test.{v} TO 'pig_chat_test'@'localhost';" for v in views if v != "v_account_owners"))


@pytest.fixture(scope="session")
def database():
    if not shutil.which("mysql"):
        pytest.skip("MySQL integration tests require the mysql CLI")
    try:
        _mysql("SELECT 1;")
    except RuntimeError as exc:
        pytest.skip(f"MySQL integration tests require a reachable TEST_DB server: {exc}")
    build_database()
    yield
    _mysql("DROP DATABASE IF EXISTS pig_city_test; DROP USER IF EXISTS 'pig_chat_test'@'localhost';")


@pytest.fixture
def fresh(database):
    """Rebuilds the data for tests that change it."""
    from core import db
    db.app_engine().dispose(); build_database()
    yield
    db.app_engine().dispose()


@pytest.fixture(scope="session")
def storage_dirs(tmp_path_factory):
    root = tmp_path_factory.mktemp("pigcity-storage")
    chroma = root / "chroma"
    knowledge = root / "knowledge"
    chroma.mkdir()
    knowledge.mkdir()
    return {"chroma": chroma, "knowledge": knowledge}


@pytest.fixture(scope="session")
def users():
    from core.auth import User
    return {"admin": User(1, "mayor@pigcity.example", "Sample Mayor", "admin"), "player": User(2, "visitor@pigcity.example", "Sample Visitor", "player")}
