"""Avatars, sign-in history, activity and badges for the profile page.

What is stored: the avatar choice (players.avatar_key / avatar_color) and one row per sign-in (player_sign_ins).
What is calculated on the fly from existing tables: city stats, question counts, level and badges, so nothing is stored twice.
"""
import dataclasses
import re

from sqlalchemy import text

from . import db
from .auth import User
from .crud import Invalid

# key -> (emoji, label). The keys match the ENUM in players.avatar_key.
AVATARS = {
    "pip": ("🐹", "Pip"), "bun": ("🐰", "Bun"), "mouse": ("🐭", "Mouse"), "hedgehog": ("🦔", "Hedgehog"),
    "fox": ("🦊", "Fox"), "bear": ("🐻", "Bear"), "panda": ("🐼", "Panda"), "chick": ("🐥", "Chick"),
}
DEFAULT_COLOR = "#F7C6D3"
PALETTE = ["#F7C6D3", "#FAD7A0", "#FCF3B0", "#C9E7C0", "#BFE3F0", "#D5C6F0", "#F5C2B8", "#E8DCCB"]
_COLOR = re.compile(r"^#[0-9A-Fa-f]{6}$")
Log = list[tuple[str, dict]]


def avatar_html(key: str, color: str, size: int = 64) -> str:
    """A round avatar bubble. The color is checked against a strict pattern before it goes into the HTML."""
    emoji = AVATARS.get(key, AVATARS["pip"])[0]
    color = color if _COLOR.match(color or "") else DEFAULT_COLOR
    return (f'<div style="width:{size}px;height:{size}px;border-radius:50%;background:{color};display:flex;align-items:center;'
            f'justify-content:center;font-size:{int(size * 0.55)}px;border:3px solid #fff;box-shadow:0 3px 10px rgba(120,60,40,.2);">{emoji}</div>')


def record_sign_in(player_id: int) -> None:
    with db.app_engine().begin() as conn:
        conn.execute(text("INSERT INTO player_sign_ins (player_id) VALUES (:p)"), {"p": player_id})


def update_profile(user: User, display_name: str, avatar_key: str, avatar_color: str) -> tuple[User, Log]:
    """Saves the player's own name and avatar. Returns the updated User and the SQL that ran."""
    name = " ".join((display_name or "").split())
    if not 1 <= len(name) <= 80:
        raise Invalid("Display name must be 1 to 80 characters.")
    if avatar_key not in AVATARS:
        raise Invalid("Pick one of the avatars.")
    if not _COLOR.match(avatar_color or ""):
        raise Invalid("That color is not valid.")
    sql = "UPDATE players SET display_name = :n, avatar_key = :k, avatar_color = :c WHERE player_id = :p"
    params = {"n": name, "k": avatar_key, "c": avatar_color.upper(), "p": user.player_id}
    with db.app_engine().begin() as conn:
        conn.execute(text(sql), params)
    return dataclasses.replace(user, display_name=name, avatar_key=avatar_key, avatar_color=avatar_color.upper()), [(sql, params)]


# ---------------------------------------------------------------- stats
_OWN = "JOIN cities c ON c.city_id = {t}.city_id WHERE c.player_id = :p"
QUERIES = {
    "member_since": "SELECT created_at AS v FROM players WHERE player_id = :p",
    "cities": "SELECT COUNT(*) AS v FROM cities WHERE player_id = :p",
    "pigs": "SELECT COUNT(*) AS v FROM citizens z " + _OWN.format(t="z"),
    "buildings": "SELECT COUNT(*) AS v FROM v_buildings vb " + _OWN.format(t="vb"),
    "businesses": "SELECT COUNT(*) AS v FROM v_businesses vb " + _OWN.format(t="vb"),
    "treasury": "SELECT COALESCE(SUM(vc.treasury_coins), 0) AS v FROM v_cities vc " + _OWN.format(t="vc"),
    "sql_questions": """SELECT COUNT(*) AS v FROM ai_messages m JOIN ai_conversations a ON a.conversation_id = m.conversation_id
                        WHERE a.player_id = :p AND m.role = 'user' AND a.assistant IN ('sql_chat', 'unified')""",
    "rag_questions": """SELECT COUNT(*) AS v FROM ai_messages m JOIN ai_conversations a ON a.conversation_id = m.conversation_id
                        WHERE a.player_id = :p AND m.role = 'user' AND a.assistant IN ('rag', 'unified')""",
    "sign_ins": "SELECT COUNT(*) AS v FROM player_sign_ins WHERE player_id = :p",
}
RECENT = "SELECT signed_in_at FROM player_sign_ins WHERE player_id = :p ORDER BY signed_in_at DESC, sign_in_id DESC LIMIT 5"


def overview(player_id: int) -> tuple[dict, list[dict], Log]:
    """Everything the profile page shows: numbers, the last few sign-ins, and the SQL used."""
    params = {"p": player_id}
    stats, log = {}, []
    for key, sql in QUERIES.items():
        stats[key] = (db.one(sql, params) or {}).get("v")
        log.append((" ".join(sql.split()), params))
    recent = db.rows(RECENT, params)
    log.append((RECENT, params))
    stats["points"] = (int(stats["pigs"]) + 2 * int(stats["buildings"]) + 3 * int(stats["businesses"])
                       + 2 * (int(stats["sql_questions"]) + int(stats["rag_questions"])) + int(stats["sign_ins"]))
    return stats, recent, log


def level(points: int) -> tuple[int, int]:
    """(level, points into this level out of 10). Every 10 points is a new level."""
    return 1 + points // 10, points % 10


TITLES = ["Pigling", "Hay Helper", "Town Builder", "Mayor in Training", "Mayor", "Grand Mayor", "Pig City Legend"]


def title_for(lvl: int) -> str:
    return TITLES[min(lvl - 1, len(TITLES) - 1)]


# (emoji, name, what it takes, stat key, target)
BADGES = [
    ("🐹", "First pig", "Have a guinea pig in your city", "pigs", 1),
    ("🏠", "Builder", "Have 5 buildings", "buildings", 5),
    ("🏪", "Shopkeeper", "Have 3 businesses", "businesses", 3),
    ("💰", "Full treasury", "Hold 1,000 coins across your cities", "treasury", 1000),
    ("💬", "Curious mayor", "Ask the Mayor's assistant a question", "sql_questions", 1),
    ("📚", "Bookworm", "Ask the Knowledge assistant a question", "rag_questions", 1),
    ("🔁", "Regular", "Sign in 3 times", "sign_ins", 3),
]
