# Pig City SQL Chat

SQL Chat lets a signed-in player ask plain-English questions about their linked cloud town, then shows the selected SQL template and the rows returned by PostgreSQL. Try questions such as “How many residents do I have?”, “Show my residents and their needs”, or “What resources are in my town?”

## Supported data and persistence

The initial read-only report catalog covers:

| Report | Source |
|---|---|
| Town overview | `towns` and `town_population_summary` |
| Residents | `town_citizens` |
| Resident needs | Current health, happiness, food and water fields in `town_citizens` |
| Resources | `town_resource_balances` |

These are accepted cloud-checkpoint projections, not live local state, historical events, a financial ledger, or proof of production and consumption. Town IDs remain scoped to cloud saves; telemetry town IDs are not used here. Data shown can lag local changes until the cloud save completes.

SQL Chat has no gameplay write authority, economic effect, or persistent chat/query history. It stores no town data, prompt, SQL statement, or result. The question is sent to Anthropic to select a report and row cap; town records and query results are not sent to Anthropic. Chat content remains in page memory only. Existing cloud saves, local saves, and restore history are unchanged.

## Query generation and execution

The model returns a structured selection from four fixed report names plus an integer row limit. Server code validates both values and renders the matching parameterized SQL preview. The server then calls `pigcity_sql_chat_report` using the user's JWT, town ID and limit as RPC parameters. PostgreSQL runs the corresponding fixed report branch and returns JSON rows. The model never supplies executable SQL, table names, columns, predicates, or parameter values.

For example, “Show my residents and their needs” can select the `resident_needs` report. The preview is equivalent to:

```sql
select c.citizen_id, left(c.name, 120) as name, c.health, c.happiness, c.food, c.water, c.map
from public.town_citizens as c
join public.towns as t on t.id = c.town_id
where c.town_id = $1 and t.player_id = auth.uid()
order by c.citizen_id
limit $2;
```

`$1` and `$2` are bound RPC parameters (town ID and a validated limit from 1 to 25). SQL Chat requires a valid signed-in account and a linked cloud town. The database function is `SECURITY INVOKER`, uses a fixed empty search path, checks `towns.player_id = auth.uid()`, relies on existing owner RLS, and is executable only by `authenticated`. It returns null for an unowned town and rejects unknown report names and invalid limits. Anonymous callers cannot execute it.

The UI renders SQL, report rows, and user/model text with DOM text APIs, not HTML interpretation. Requests use the existing assistant hourly quota. Unsupported questions return a bounded capability message instead of falling back to arbitrary SQL.

## Verification and release status

The migration is additive and creates only the narrow report RPC; no table, entity, index, history, save, or economy schema is added. The isolated PostgreSQL migration-chain test verifies valid report output, the result cap, invalid report/limit rejection, owner-only access, and anonymous denial. Assistant client/browser tests cover authentication scope, query preview/execution display, and safe text rendering.

The migration and updated Edge Function are deployed to staging on PostgreSQL 17.12, but not to production. Staging grants deny anonymous access to the report RPC; owner and cross-owner database calls passed using rolled-back fixtures. Model-selected SQL Chat and cross-account Edge Function calls remain unverified. Before release, resolve production migration-history drift, finish live verification and review the production dry run after a recoverable backup. See [RAG assistant setup](RAG_ASSISTANT.md) for the shared function rollout procedure.
