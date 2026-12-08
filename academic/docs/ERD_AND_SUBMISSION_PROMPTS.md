# ERD and submission prompt record

This file records the prompts that can be preserved accurately. The project does not reconstruct exact wording from conversations that were not saved.

## Initial proposal / product requirements

The master development prompt first defined the academic and product scope:

> "Continue developing my existing Pig City application into a fully functioning, persistent, database-driven city simulation, intelligent city management platform, and advanced analytics application."

It required the assistant to inspect the existing repository, preserve the game and saves, and treat the class database as a separate MySQL model rather than replacing PostgreSQL production data.

Source: `docs/prompts/2026-12-01-master-development-instructions.md`.

## Entity identification

The prompt asked the LLM to evaluate these existing or proposed domains before creating tables:

> "Do not create redundant tables unnecessarily. Reuse existing normalized entities and relationships wherever possible."

It identified players, cities, islands, districts, buildings and building types, citizens, households, relationships, businesses, jobs, products, visits, accounts, transactions, resources, stocks, movements, daily statistics, conversations, messages, queries, citations, and knowledge documents as candidates to inspect. The final design selected only the entities needed by the implemented class application.

## ERD and DDL generation

The exact operational requirement was database-first:

> "Every new feature must be designed into the relational database before its frontend implementation."

The assistant was required to produce primary keys, foreign keys, CHECK and UNIQUE constraints, indexes, MySQL-compatible DDL, sample DML, read models, and a safe migration/testing path.

## DBML conversion

Instruction used for the ERD artifact:

> Generate DBML from the live MySQL schema, not from a hand-maintained table list, so the relationship lines and keys cannot drift from the submitted DDL.

The checked-in `academic/tools/build_docs.py` implements that requirement. It reads `information_schema`, writes `academic/erd/pig_city.dbml`, labels every relationship, calculates 1:1 or 1:N cardinality from keys, and renders the PDF with Graphviz.

## Refinement prompts

Recorded refinements focused on correctness:

1. Preserve the game and never write sample data into a real save.
2. Replace duplicated sales amounts with a foreign key from a customer visit to the transaction that paid for it.
3. Reach a building's city through district and island instead of duplicating `city_id`.
4. Use a single polymorphic `bank_accounts` table with an exactly-one-owner check instead of separate citizen, business, and treasury account tables.
5. Keep `balance_coins` as a transaction-protected current-state value, then verify it equals the ledger.
6. Generate the ERD, relationship definitions, and data dictionary from the live schema.
7. Add all safe application behavior before visual polish.

## Streamlit and LLM development

The saved development summary records the main application-generation request:

> "for the final pres i think we need a web app"

The task asked for a Streamlit CRUD application, analytics, SQL Chat, RAG, database explorer, and course deliverables. Exact course-assignment text was supplied during the session but is not stored verbatim in the repository; later prompts in this file and `LLM_PROMPTS.md` describe the delivered requirements without inventing a transcript.

## Documentation and submission prompt

The documentation prompt requested a Markdown report that reads the schema, DBML, Python application, and verification results, then covers:

1. Project overview and scope.
2. Conceptual and logical database design.
3. Normalization, constraints, relationships, and indexing.
4. Streamlit architecture and CRUD.
5. Plotly analytics.
6. SQL Chat and RAG architecture/security.
7. Challenges, verification, and future work.
8. Appendix relationships, data dictionary, screenshots, and sample conversations.

The generated report is `academic/report/PROJECT_REPORT.md`; its appendix is `academic/report/APPENDIX.md`.
