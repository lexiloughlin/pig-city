"""Small admin commands for the Pig City manager. Passwords are typed at a hidden prompt, never stored in files.

  python manage.py set-password <email>     set or change a player's app password
  python manage.py list-users               show accounts and whether they can sign in
  python manage.py enable-chat-user         unlock the read-only SQL Chat account and set its password
"""
import getpass
import sys

from sqlalchemy import text

from core import auth, db


def main(argv: list[str]) -> int:
    if len(argv) >= 2 and argv[0] == "set-password":
        row = db.one("SELECT player_id FROM players WHERE email = :e", {"e": argv[1].lower()})
        if not row:
            print("No player with that email."); return 1
        first, second = getpass.getpass("New password: "), getpass.getpass("Again: ")
        if first != second:
            print("The passwords do not match."); return 1
        with db.app_engine().begin() as conn:
            conn.execute(text("UPDATE players SET password_hash = :h WHERE player_id = :p"), {"h": auth.hash_password(first), "p": row["player_id"]})
        print("Password set."); return 0
    if argv[:1] == ["list-users"]:
        for r in db.rows("SELECT email, display_name, role, password_hash IS NOT NULL AS can_sign_in FROM players ORDER BY player_id"):
            print(f"{r['email']:32} {r['role']:7} {'can sign in' if r['can_sign_in'] else 'no password yet'}")
        return 0
    if argv[:1] == ["enable-chat-user"]:
        first, second = getpass.getpass("Password for pig_chat_ro: "), getpass.getpass("Again: ")
        if first != second or len(first) < 12 or "'" in first or "\\" in first:
            print("Use the same password twice, at least 12 characters, without quotes or backslashes."); return 1
        with db.app_engine().begin() as conn:
            conn.exec_driver_sql(f"ALTER USER 'pig_chat_ro'@'localhost' IDENTIFIED BY '{first}' ACCOUNT UNLOCK")
        print("Done. Put the same password in .env as CHAT_DB_PASSWORD, with CHAT_DB_USER=pig_chat_ro."); return 0
    print(__doc__); return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
