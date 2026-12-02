---
title: Security
category: technical
feature: security
status: implemented
updated: 2026-12-01
---

# Security

## Passwords and sign-in
Passwords are stored as PBKDF2-SHA256 hashes with a random salt, never as text. Passwords are typed at a hidden prompt by `manage.py`, not stored in files.

## Permissions
Every function that changes data checks the user's role and city access itself. Hiding a button is never the only protection. Players cannot open another player's city even by changing the request.

## SQL injection
All app queries use bound parameters. User input is never pasted into SQL text.

## SQL Chat
The language model only writes text. The app parses it into a syntax tree and allows one SELECT that reads only the approved analytics views and uses only approved functions. Each view is rewritten to the signed-in city's rows. The query runs as a database account that can only read those views, in a read-only transaction, with a time limit and a row limit. Blocked queries are reported as blocked and no answer is invented.

## Prompt injection
Text coming back from the database or from knowledge documents is passed to the model marked as data, with an instruction to ignore instructions inside it. Because the model cannot run anything itself, an injected instruction cannot reach the database.

## API keys
Keys are read from environment variables on the server side. They are never sent to the browser, written to logs, stored in the database or committed to GitHub. Error messages never include the key.

## Limits
Requests per minute and per day, maximum answer length, request timeout and retries are set in `.env`.
