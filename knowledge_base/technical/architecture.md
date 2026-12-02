---
title: Application architecture
category: technical
feature: architecture
status: implemented
updated: 2026-12-01
---

# Application architecture

## Parts
- The game: one HTML page with JavaScript, hosted on GitHub Pages, with a Mac app wrapper. It saves to the browser and to Supabase.
- The Pig City Manager: a Streamlit app in `city_manager/`, written in Python, that talks to a local MySQL database.

## Layers of the manager
`app.py` handles sign-in, the sidebar and navigation. `views/` holds one file per page and contains no SQL for changes. `core/crud.py` holds every create, read, update and delete statement and checks permissions itself. `core/auth.py` handles password hashing, roles and which cities a user may see. `core/sql_guard.py`, `core/sql_chat.py` and `core/rag.py` are the AI features. `core/llm.py` hides the provider (OpenAI, Anthropic or Ollama) behind one function.

## Pages
City overview, Guinea pigs, Buildings, Businesses, Analytics, Ask your city (SQL Chat), Knowledge assistant and Database explorer.

## Roles
Admins can create, read, update and delete. Players can read and update. Players see only their own cities. Changes are only allowed in cities marked as demo, so the protected sample city cannot be damaged in a demonstration.

## Configuration
Settings such as the database password, the model name and API keys come from a `.env` file that is never committed. `.env.example` lists every setting without values.
