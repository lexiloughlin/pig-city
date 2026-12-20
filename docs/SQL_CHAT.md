# Pig City SQL Chat

Open **Ask** in Pig City, choose **My town**, and type a message such as “How many residents do I have?” Press Enter to send or Shift+Enter for a new line. Expand **Quick reports** to run a preset. Chat about your town requires a signed-in account and a linked cloud town.

## Supported data and persistence

The read-only report catalog covers these cloud-save projections.

| Report | Source |
|---|---|
| Town overview | `towns` and `town_population_summary` |
| Residents | `town_citizens` |
| Resident needs | Current health, happiness, food and water fields in `town_citizens` |
| Resources | `town_resource_balances` |
| Resident rankings, name lookup and saved-map counts | `town_citizens` |

Reports reflect the last accepted cloud save. Local changes appear after they sync. SQL Chat uses the cloud town UUID and reads the current projection of that town. Historical telemetry, financial entries, production, and consumption are outside this report catalog.

Chat content lives in page memory. Report execution is read-only, and the existing assistant quota retains short-lived request counts. This change needs no additions to save formats, the database schema, gameplay history, or the economy.

Ask “Who are the three hungriest pigs in Home Town?” and then “What about Job City?” The second question keeps the food ranking and its three-row limit and changes the map. The same follow-up works with a resident count, roster, or full-name lookup. A complete new question can start a different report within the same conversation.

SQL Chat keeps the last six successful report choices in the current chat. A short follow-up such as “What about Job City?” uses the most recent answer. To return to an earlier one, name its topic or number. For example, ask for a hunger ranking, ask about the treasury, and then say “Go back to the hunger ranking, but for Job City.” Report numbers count successful replies in order. If more than one earlier report fits, the chat asks you to choose.

The Edge Function signs the report choices for the active account and town. Typed questions and quick reports can extend that history. Starting a new chat, reloading, switching modes, or changing accounts or towns clears it. Unanswered messages leave the earlier answers available. For other dependent follow-ups, the model may receive the retained report choices, including names already supplied in a question. New standalone questions need only the current message. It receives no earlier questions, result rows, account ID, or town ID.

## Query generation and execution

Quick report buttons select a fixed report directly in the Edge Function. For a typed question, Anthropic receives the question and returns a structured report selection or a reason the data cannot answer it. The prompt includes Pig City vocabulary, examples for each report, and the supported filters and rankings. Server code validates the selection and uses the signed-in user's JWT and linked town ID. It runs preset reports through `pigcity_sql_chat_report` and advanced resident reports through fixed queries over the owner-scoped resident projection. The Edge Function reads requested facts from the results and places a short answer above the table. Town records and query results stay between Supabase and the game client.

| Example question | Result |
|---|---|
| How many piggies live here? | Town-wide resident count from the overview |
| List the first three pigs and their personality traits. | Up to three residents in resident ID order |
| Show my pigs’ health and food. | Resident needs table |
| How much hay and water do I have? | Hay and water balances from the resource report |
| Who are the three hungriest pigs in Home Town? | Up to three residents on the saved Home Town map, ordered by lowest food score |
| Show Mochi’s current needs. | Residents matching the saved name Mochi and their current scores |
| How many pigs are in Job City? | Exact count of residents on the saved Job City map |

Rank residents by highest or lowest health, happiness, food, or water score. Lower food and water scores represent greater hunger and thirst. PostgreSQL filters by saved map and sorts the matching residents before applying the requested row cap. Rankings skip missing scores and use resident ID to break ties. Lookups match the full saved name case-insensitively and show all matching IDs up to the cap. Counts cover every resident on the requested saved map, including towns with more than 25 residents. The saved map reflects the location recorded in the cloud checkpoint.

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

Answers appear as chat messages. **View report** shows the rows and the requested cap. Open **View SQL** inside it to inspect the parameterized query. The conversation is kept in page memory and clears when the linked town or signed-in account changes. Report values, SQL, and messages render as plain text. Both ways of running reports use the existing assistant hourly quota. Unsupported questions receive a description of the available reports.

## Verification and release status

Quick reports are live on the [public game](https://lexiloughlin.github.io/pig-city/) as of December 8, 2026. GitHub Pages published the initial quick reports from `91e2604` and the typed-answer display from `519ddc7`. Production `pig-city-assistant` version 8 added resident rankings, exact name searches, saved-map rosters, and exact map counts. Versions 9 and 10 added SQL Chat follow-ups using the last successful report. Versions 11 and 12 let players refer to any of the six most recent answered reports. These versions use the existing owner-scoped read projection and report RPC. Staging still serves the previous question-planning release.

On December 19, 2026, a read-only Supabase deployment check confirmed production version 12 is active and its eight TypeScript source files exactly match the restored six-report implementation in this repository. Staging version 13 still uses the earlier report planner and has no signed report history. The current frontend forwards opaque signed history on typed questions and quick reports. The production backend already supports that contract, and accepts valid legacy single-report tokens for the same user and town. No new deployment or migration was required to restore the integration. The local documentation and cloud-client tests passed, as did all 23 Deno assistant tests and the Edge Function type check. The Electron browser test also passed, covering chat controls, explicit guide consent, safe report rendering and scoped multi-turn SQL context.

The production v4 planner matched 13 of 14 expected report routes or declines on a disposable town. Version 5 matched all 14 and passed all four quick report checks. Version 6 passed the two targeted follow-up checks for a direct treasury balance and the reason given for declining a farm-production question. The published web game also passed four typed checks for treasury, combined hay and water balances, per-pig health and food, and a historical balance comparison.

The advanced report evaluation used 32 disposable residents. Production v7 passed 16 of 18 checks, including an exact count of 29 residents in Job City, a zero count for Squealtopia, literal punctuation in names, and denial to another account. Production v8 passed targeted rechecks for both misses: the top-three Job City health ranking and the saved Job City roster. An isolated browser verified ranking order, the Job City roster and full count, and a duplicate-name lookup in the published game. Local Deno tests exercise validated inputs, bound request parameters, exact counts, ranking limits, and the owner check. The existing PostgreSQL migration-chain suite passed with the unchanged schema.

An isolated browser clicked each button in the public game against production Supabase. Town overview returned one row, Residents two, Resident needs two, and Resource balances four, all with HTTP 200 and the expected synthetic values, including zero. Direct production requests confirmed that explicit quick reports select the fixed report even when the accompanying question is unsupported. A different account received HTTP 404, anonymous access received HTTP 401, and an unknown report received HTTP 400. The two disposable accounts and their town records were removed. This verification covers the web game.

Local checks passed in Electron and PGlite PostgreSQL 19. They cover empty results, safe rendering, clearing old results when the linked town changes, fixed report limits, and owner isolation. A mocked Edge request verified the preset path without a model key, quota enforcement, and typed report selection.

The original migration-chain test verified result limits, invalid report and limit rejection, owner-only access, and anonymous denial. The previous Edge Function release included the quota compatibility fix for Supabase secret API keys and was deployed to staging and production independently of migrations. Earlier signed-in model-selected `resident_needs` checks in staging and production each returned two synthetic residents, and the disposable accounts were deleted. The guide smoke tests returned HTTP 200. Anonymous SQL Chat returned HTTP 401. A two-account production test returned HTTP 404 and no rows for a request to another account's town. At that release, dry runs showed two unrelated pending migrations for building projections and the market ledger. Production migration registry verification was blocked because `SUPABASE_DB_PASSWORD` was unavailable. For earlier deployment details, see [RAG assistant setup](RAG_ASSISTANT.md).
