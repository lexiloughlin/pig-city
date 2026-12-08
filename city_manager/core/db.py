"""Database connections. Two engines: the app's own account, and the read-only account used by SQL Chat."""
from functools import lru_cache

from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL, Engine

from .config import settings


def _url(user: str, password: str) -> URL:
    return URL.create("mysql+mysqlconnector", username=user, password=password or None, host=settings.db_host,
                      port=settings.db_port, database=settings.db_name, query={"charset": "utf8mb4"})


@lru_cache(maxsize=1)
def app_engine() -> Engine:
    return create_engine(_url(settings.db_user, settings.db_password), pool_pre_ping=True, pool_recycle=1800)


@lru_cache(maxsize=1)
def chat_engine() -> Engine:
    ok, why = settings.chat_db_ready()
    if not ok:
        raise RuntimeError(why)
    return create_engine(_url(settings.chat_db_user, settings.chat_db_password), pool_pre_ping=True, pool_recycle=1800)


def rows(sql: str, params: dict | None = None) -> list[dict]:
    """Run a read query with the app account and return a list of dicts."""
    with app_engine().connect() as conn:
        return [dict(r._mapping) for r in conn.execute(text(sql), params or {})]


def one(sql: str, params: dict | None = None) -> dict | None:
    found = rows(sql, params)
    return found[0] if found else None


def required_one(sql: str, params: dict | None = None, message: str = "Expected database row was not found.") -> dict:
    found = one(sql, params)
    if found is None:
        raise RuntimeError(message)
    return found
