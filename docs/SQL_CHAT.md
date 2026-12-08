# Pig City SQL Chat

Open the Pig City helper, choose **SQL Chat (my cloud town)**, and select **Town overview**, **Residents**, **Resident needs**, or **Resources** to run that report. You can also ask in plain English, for example “How many residents do I have?” SQL Chat requires a signed-in account and a linked cloud town.

## Supported data and persistence

The read-only report catalog covers these cloud-save projections.

| Report | Source |
|---|---|
| Town overview | `towns` and `town_population_summary` |
| Residents | `town_citizens` |
| Resident needs | Current health, happiness, food and water fields in `town_citizens` |
| Resources | `town_resource_balances` |

Reports reflect the last accepted cloud save. Local changes appear after they sync. SQL Chat uses the cloud town UUID and reads the current projection of that town. Historical telemetry, financial entries, production, and consumption are outside this report catalog.

Chat content lives in page memory. Report execution is read-only, and the existing assistant quota retains short-lived request counts. This change needs no additions to save formats, the database schema, gameplay history, or the economy.

## Query generation and execution

Quick report buttons select a fixed report directly in the Edge Function. For a typed question, Anthropic receives the question and returns a structured report selection or a reason the data cannot answer it. The prompt includes Pig City vocabulary, examples for each report, and the limits on ranking, filters, and history. Server code validates the selection and calls `pigcity_sql_chat_report` with the signed-in user's JWT, linked town ID, report name, and cap. PostgreSQL returns the rows. When a question asks for a count, average, last save time, or resource balance, the Edge Function reads the requested values from those rows and places a short answer above the table. Town records and query results stay between Supabase and the game client.

| Example question | Result |
|---|---|
| How many piggies live here? | Town-wide resident count from the overview |
| List the first three pigs and their personality traits. | Up to three residents in resident ID order |
| Show my pigs’ health and food. | Resident needs table |
| How much hay and water do I have? | Hay and water balances from the resource report |
| Which five pigs are hungriest? | Explains that the resident report uses resident ID order |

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

Results show the rows and the requested cap. An empty result explains that the cloud save returned no matching rows. Expand the parameterized SQL preview to inspect the query. The interface clears previous answers when the linked town or signed-in account changes. Report values, SQL, and messages render as plain text. Both ways of running reports use the existing assistant hourly quota. Unsupported questions receive a description of the available reports.

## Verification and release status

Quick reports are live on the [public game](https://lexiloughlin.github.io/pig-city/) as of December 8, 2026. GitHub Pages published the initial quick reports from `91e2604` and the typed-answer display from `519ddc7`. Production `pig-city-assistant` version 6 uses structured question planning and answers from the returned rows. These releases use the existing report RPC. Staging still serves the previous question-planning release.

The production v4 planner matched 13 of 14 expected report routes or declines on a disposable town. Version 5 matched all 14 and passed all four quick report checks. Version 6 passed the two targeted follow-up checks for a direct treasury balance and the reason given for declining a farm-production question. The published web game also passed four typed checks for treasury, combined hay and water balances, per-pig health and food, and a historical balance comparison.

An isolated browser clicked each button in the public game against production Supabase. Town overview returned one row, Residents two, Resident needs two, and Resource balances four, all with HTTP 200 and the expected synthetic values, including zero. Direct production requests confirmed that explicit quick reports select the fixed report even when the accompanying question is unsupported. A different account received HTTP 404, anonymous access received HTTP 401, and an unknown report received HTTP 400. The two disposable accounts and their town records were removed. This verification covers the web game.

Local checks passed in Electron and PGlite PostgreSQL 19. They cover empty results, safe rendering, clearing old results when the linked town changes, fixed report limits, and owner isolation. A mocked Edge request verified the preset path without a model key, quota enforcement, and typed report selection.

The original migration-chain test verified result limits, invalid report and limit rejection, owner-only access, and anonymous denial. The previous Edge Function release included the quota compatibility fix for Supabase secret API keys and was deployed to staging and production independently of migrations. Earlier signed-in model-selected `resident_needs` checks in staging and production each returned two synthetic residents, and the disposable accounts were deleted. The guide smoke tests returned HTTP 200. Anonymous SQL Chat returned HTTP 401. A two-account production test returned HTTP 404 and no rows for a request to another account's town. At that release, dry runs showed two unrelated pending migrations for building projections and the market ledger. Production migration registry verification was blocked because `SUPABASE_DB_PASSWORD` was unavailable. For earlier deployment details, see [RAG assistant setup](RAG_ASSISTANT.md).
