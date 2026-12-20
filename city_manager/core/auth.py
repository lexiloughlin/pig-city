"""Sign-in and permissions.

Passwords are stored as PBKDF2-SHA256 hashes (never plain text). Every data-changing function in crud.py
calls require() itself, so hiding a button is never the only thing stopping an action.
"""
import hashlib
import hmac
import os
from dataclasses import dataclass

from . import db

ITERATIONS = 310_000


@dataclass(frozen=True)
class User:
    player_id: int
    email: str
    display_name: str
    role: str  # 'admin' or 'player'
    avatar_key: str = "pip"
    avatar_color: str = "#F7C6D3"


class NotAllowed(Exception):
    """Raised when the signed-in user may not do something. The message is safe to show."""


def hash_password(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Use a password of at least 8 characters.")
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    try:
        scheme, iterations, salt, digest = (stored or "").split("$")
        if scheme != "pbkdf2_sha256":
            return False
        check = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), int(iterations))
        return hmac.compare_digest(check.hex(), digest)
    except (ValueError, TypeError):
        return False


def sign_in(email: str, password: str) -> User | None:
    row = db.one("SELECT player_id, email, display_name, role, avatar_key, avatar_color, password_hash FROM players WHERE email = :e", {"e": email.strip().lower()})
    # verify even when the account is unknown, so timing does not reveal which emails exist
    if not verify_password(password, row["password_hash"] if row else "pbkdf2_sha256$1$00$00") or not row:
        return None
    return User(row["player_id"], row["email"], row["display_name"], row["role"], row["avatar_key"], row["avatar_color"])


def demo_name_only() -> bool:
    """True only when the class-demo launcher sets DEMO_NAME_ONLY=1. Normal runs always require a password."""
    return os.getenv("DEMO_NAME_ONLY") == "1"


def demo_sign_in(name: str) -> User | None:
    """Class demo only: sign in as the sample mayor with no password, showing the typed name. Returns None unless the demo flag is set."""
    name = name.strip()[:60]
    if not demo_name_only() or not name:
        return None
    row = db.one("SELECT player_id, email, role FROM players WHERE email = :e", {"e": "mayor@pigcity.example"})
    return User(row["player_id"], row["email"], name, row["role"]) if row else None


def refresh(user: User) -> User:
    row = db.one("SELECT player_id, email, display_name, role FROM players WHERE player_id = :p",
                 {"p": user.player_id})
    if not row:
        raise NotAllowed("This account is no longer available. Sign in again.")
    shown = user.display_name if demo_name_only() and row["player_id"] == user.player_id else row["display_name"]
    return User(row["player_id"], row["email"], shown, row["role"])


# What each role may do. Admins manage records; players can look things up and update, but not create or delete.
PERMISSIONS = {
    "admin": {"read", "create", "update", "delete", "refresh_knowledge"},
    "player": {"read", "update"},
}


def can(user: User, action: str) -> bool:
    return action in PERMISSIONS.get(refresh(user).role, set())


def _cities_for(user: User) -> list[dict]:
    if user.role == "admin":
        return db.rows("SELECT city_id, name, is_demo, player_id FROM cities ORDER BY city_id")
    return db.rows("SELECT city_id, name, is_demo, player_id FROM cities WHERE player_id = :p ORDER BY city_id", {"p": user.player_id})


def cities_for(user: User) -> list[dict]:
    """Cities the account may currently see, after refreshing its persisted role."""
    return _cities_for(refresh(user))


def require(user: User, action: str, city_id: int, writing: bool = False) -> None:
    """Checks role, city access and (for changes) that the city is a demo city."""
    current = refresh(user)
    if action not in PERMISSIONS.get(current.role, set()):
        raise NotAllowed(f"Your role ({current.role}) cannot {action} records.")
    city = next((c for c in _cities_for(current) if c["city_id"] == int(city_id)), None)
    if not city:
        raise NotAllowed("You do not have access to that city.")
    if writing and not city["is_demo"]:
        raise NotAllowed(f"{city['name']} is protected. Changes are only allowed in demo cities.")
