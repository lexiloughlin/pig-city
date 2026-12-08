# Pig City RAG assistant

## What it does

The in-game chatbot answers questions about Pig City gameplay and the documented database. Its curated index contains [the player guide](PLAYER_GUIDE.md), [SQL Chat behavior and safety](SQL_CHAT.md), the database audit, architecture, ERD, data dictionary, roadmap, migration history, feature dependencies, economy configuration, feature checklist, and reporting SQL.

Each answer can expand **How this answer was made** to see:

1. The number of passages matched and the retrieved source headings and excerpts.
2. That PostgreSQL full-text search ranked those passages by keyword relevance.
3. Whether Anthropic generated the response using retrieved evidence and, only when opted in, a limited town summary. For a no-match fallback, the UI states that no model call was made.

The current guide retrieval is PostgreSQL full-text search, not vector similarity. The `search_vector` column is a generated English `tsvector`; a GIN index accelerates matching. The search RPC stems the question into terms and ranks passages by matched terms weighted by their rarity in the corpus, returning up to five passages. This approach needs no embedding provider. SQL Chat is a separate, authenticated mode that selects fixed read-only report templates; it does not execute model-written SQL. See [SQL Chat](SQL_CHAT.md).

## Vector database status

No vector database or embedding model is configured. This iteration intentionally keeps full-text search rather than adding another embedding provider. The existing Supabase PostgreSQL database can support vector retrieval through the pgvector extension (the same general role a separate ChromaDB service would play): store an embedding beside each passage, generate an embedding for each question, and rank passages by cosine distance. That would require choosing and configuring an embedding model/provider, re-indexing the corpus with embeddings, and validating vector indexes and query behavior. Until that work is approved and implemented, describe the system as PostgreSQL full-text RAG—not vector RAG.

An illustrative pgvector design would look like this after choosing an embedding model and its dimensions; this SQL is **not part of the current migration and must not be run as-is**:

```sql
create extension if not exists vector with schema extensions;
alter table public.pigcity_knowledge_chunks
  add column embedding extensions.vector(1536);
create index on public.pigcity_knowledge_chunks
  using hnsw (embedding extensions.vector_cosine_ops);
```

The indexer would store one model-generated vector per text chunk. At question time the same model would embed the question, and a secured search RPC would order chunks by cosine distance (`<=>`) before sending the matches to Anthropic. The chosen model determines the vector dimensions, so changing models requires regenerating the corpus embeddings.

## Data boundaries and privacy

Documentation questions work without signing in. The **Use my cloud town** option is unchecked by default; enabling it sends a limited summary of the linked cloud town to Anthropic with the question. That summary contains the saved town name/version/time, resource balances, up to 40 resident names and current needs, and grouped building types. The server verifies the signed-in account against the cloud town before creating that summary. It never accepts a town ID as proof of ownership.

Chat history remains in browser memory only and is sent with follow-up questions during the current page session. Conversations are not written to Supabase or local saves. Town context comes from the current accepted cloud checkpoint and its existing citizen/resource projections; it is not historical activity or a financial ledger. Local-only or offline towns remain usable, but cannot provide server-side town context.

The database stores curated documentation chunks and short-lived HMAC-keyed quota counters only. It does not store raw IP addresses, prompts, answers, or town summaries. Anonymous requests are limited to 10 per hour per observed client IP; signed-in requests are limited to 40 per hour per account. Rate-limit keys are removed after 24 hours. Treat this as abuse reduction, not a substitute for provider billing limits.

## Setup and deployment

The four assistant migrations and `pig-city-assistant` Edge Function are deployed to staging (`ygpcjnqavlflaeewlaaz`) and production (`mrbmybiwxayhhneixdgc`). Production runs PostgreSQL 17.11; staging runs 17.12. Production's schema, RLS, grants and function privileges are installed, and the curated 13-source documentation allowlist is indexed in both projects. A real staging Anthropic response cited the player guide's pause controls. A live anonymous production guide request generated an answer citing `docs/PLAYER_GUIDE.md`'s Controls section, with no town context. Real signed-in staging owner and cross-owner checks passed; production signed-in checks remain outstanding. The production backup was restored and verified before changes; the migration registry now matches the local chain. See [migration history](../DATABASE_MIGRATION_HISTORY.md).

1. The production backup and migration-history review are complete. The dry run contained only the four reviewed migrations; they are applied to production. Catalog checks confirmed table RLS, anonymous search access, denied direct knowledge-table access, service-role-only indexing/quota execution, and authenticated town-context/SQL-report execution. Staging retains its owner RLS and now has the minimal authenticated save/restore grants.
2. The required `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` names are configured in the hosted projects; secret values must remain private. Never put them in a command line, the game client, or a checked-in file. Optionally set `ANTHROPIC_MODEL`; the default is `claude-haiku-5-5`.
3. Deploy the function:

   ```powershell
   supabase functions deploy pig-city-assistant --remote=mrbmybiwxayhhneixdgc --use-api --no-verify-jwt
   ```

   `supabase/config.toml` disables gateway JWT enforcement so documentation-only requests can be anonymous. The function itself validates signed JWTs before it will read town context.
4. Index the game and database documentation from a trusted developer machine. The indexer reads the curated source allowlist in `scripts/index-assistant-docs.cjs`, chunks each source, and replaces that source's passages through the service-role-only RPC. Keep the service-role key only in the environment; do not commit it:

   ```powershell
   $env:SUPABASE_URL = "https://mrbmybiwxayhhneixdgc.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "<authorized service-role key>"
   npm.cmd run index:assistant-docs
   Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY
   ```

5. Verify production passage counts by source, anonymous retrieval, signed-in owner and cross-owner context, SQL Chat, invalid JWT handling, quota limits, and absence of prompt/answer/town-summary persistence before enabling the feature for players.

## Local checks and limitations

`npm.cmd run test:assistant` checks chunking for every configured source, the cloud client's town-consent boundary, and the in-game chat UI including retrieval/generation and SQL preview/execution explanations. The migrations are included in `scripts/test-cloud-town-projection.cjs`; the full migration chain and owner/anonymous SQL report checks run locally with PGlite. The Edge Function passed `deno check --no-lock --node-modules-dir=none`, and `deno test --no-lock --node-modules-dir=none supabase/functions/pig-city-assistant/auth.test.ts` checks anonymous credential classification. Staging's PostgreSQL 17.12 accepted the recovered historical versions after the assistant versions; its migration registry is current. Staging checks verified anonymous retrieval, a cited model answer, denied anonymous town/SQL access, owner/cross-owner RPC behavior, and the anonymous quota limit. Two disposable staging Auth users then verified real signed-in owner town context and SQL Chat, cross-owner data denial and assistant 404 behavior, and invalid-JWT 401 behavior. Cleanup was verified: no test users, towns, or town versions remain, and the two test-generated HMAC quota counters were removed. The staging grants permit authenticated town writes and version inserts/deletes under owner RLS. A synthetic authenticated-role save/restore check also passed inside a rolled-back transaction. Production's migration, RLS, function grants and 13-source index are installed; an anonymous guide retrieval generated a cited response without town context. Both environments' documentation indexes were refreshed after this status update. Production signed-in ownership and SQL Chat, cross-device restore, quota concurrency, and gateway IP trust remain release checks.
