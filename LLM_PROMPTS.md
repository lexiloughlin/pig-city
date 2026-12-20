# LLM prompts used to build Pig City

The actual prompts given to the AI assistant, kept word for word in `docs/prompts/`. Newest phase first is not used here: entries are in the order they were given.

| # | Date | Used for | Prompt | What came of it |
|---|---|---|---|---|
| 1 | 2026-12-01 | Master development instructions for this phase: preservation, database-first rule, audit, SQL Chat, RAG, Streamlit, analytics, academic deliverables | [Master development instructions](docs/prompts/2026-12-01-master-development-instructions.md) | Checkpoint branch, academic MySQL schema, sample data and views. See `DEVELOPMENT_LOG.md` |
| 2 | 2026-12-01 | Schema design and code generation: personalized Main Pig character system | [Main Pig character system](docs/prompts/2026-12-01-main-pig-character-system.md) | Character tables and functions, character editor, breed and outfit drawing, header menu. See `docs/MAIN_PIG.md` |
| 3 | 2026-12-01 | Code generation: Streamlit app. The message was the course deliverables list and presentation requirements, pasted with class example files, after "for the final pres i think we need a web app" | Not copied here: it is the course assignment text | `city_manager/`: sign-in, two CRUD sets, analytics, SQL Chat, database explorer |
| 4 | 2026-12-06 | Feature design, schema design and code generation: City Development Pathway (50 city levels, objectives, XP, unlocks, branches, existing-city placement) | [City Development Pathway](docs/prompts/2026-12-06-city-development-pathway.md) | Levels 1–10 playable with the City Journey screens, progression migration and tests; levels 11–50 defined. See `docs/CITY_PROGRESSION.md` |
| 5 | 2026-12-06 | Rollout order, Legacy Mode and next phase for the City Development Pathway (backup, migration review and deployment, testing, publishing) | [Pathway rollout](docs/prompts/2026-12-06-city-development-pathway-rollout.md) | Backup, three hosted rollouts, Legacy mode, play-through and tests done; publishing held; next phase not started. Outcome table in the prompt file. |

Shorter prompts from the same session, in the player's words: "what happened to the log in button in my pig city repo" (debugging: led to the header Sign in button), "can u update everything" (merged the sharing and performance branches).

Prompts from before this file existed were not recorded and are not reconstructed here.
