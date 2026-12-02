# Real-town profiles

`assets/js/real-towns.js` holds published figures for real places and the rules that turn them into starting settings for a Pig City town, so a town's economy can be modeled on a real one.

**Status (2026-12-01): data and rules are written and tested. Nothing in the game uses them yet.** The file is not loaded by `index.html`. Wiring it into the economy is the game session's work (see "How the economy should use it").

## The places

| Profile id | Place | Kind | What makes it distinct |
|---|---|---|---|
| `us` | United States | baseline | Every index is measured against this row |
| `dallas-tx` | Dallas | big city | 58% of homes rented, poverty 17.2%, 26-minute commute |
| `highland-park-tx` | Highland Park | wealthy enclave | Income per person 4.3 times the U.S., 88% homeowners, homes 6.2 times the U.S. value |
| `midland-tx` | Midland | oil boomtown | 70% in the labor force, 29% under 18, retail spending 1.6 times the U.S. |
| `fredericksburg-tx` | Fredericksburg | tourist and retirement town | 34% aged 65 or over, restaurant and hotel sales per resident 4 times the U.S. |

Plano and College Station were planned, but their Census pages could not be read on 2026-12-01, so they are not included.

## Source

U.S. Census Bureau QuickFacts, vintage 2023: American Community Survey 2019–2023 five-year estimates (2023 dollars), Population Estimates for July 1 2023, and the 2022 Economic Census and Annual Business Survey. Read on 2026-12-01. Each profile carries the page it came from in `url`. One vintage is used for every place so they can be compared.

Two cautions:
- Highland Park's median household income is published only as "$250,000+". The profile stores 250,000 with `medianHouseholdIncomeTopCoded: true`, and anything computed from it is an upper or lower bound. Income comparisons use income per person, which is not capped.
- QuickFacts has no unemployment rate and no jobs-by-industry breakdown. Neither is in the profiles. Adding them needs another source (ACS table DP03 or the Bureau of Labor Statistics).

## What the file gives you

| Function | Returns | Is it a census fact? |
|---|---|---|
| `PigRealTowns.PROFILES`, `get(id)` | The published figures | Yes |
| `indices(profile)` | Each figure divided by the U.S. figure (1.00 = national average), plus rent as a share of income | Arithmetic on census facts |
| `settings(profile)` | Wage, rent, home price, shop demand and visitor spending multipliers (clamped), owner share, household size, businesses per 100 residents | **No. These are translation rules chosen for the game** |
| `townMix(profile, residents)` | For a town of that many pigs: young, working-age, elders, workers, households, owners, renters, businesses | Scaled census shares, rounded to whole pigs |

Indices today:

| Place | Income | Rent | Home value | Retail spending | Dining and lodging | Business density | Rent as % of income |
|---|---|---|---|---|---|---|---|
| United States | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 20.6 |
| Dallas | 1.02 | 1.04 | 0.97 | 1.17 | 1.49 | 1.26 | 24.8 |
| Highland Park | 4.32 | 1.64 | 6.22 | 1.91 | 2.85 | 2.82 | at most 10.6 |
| Midland | 1.14 | 1.04 | 0.98 | 1.57 | 1.59 | 1.74 | 18.5 |
| Fredericksburg | 0.95 | 1.01 | 1.46 | 2.38 | 4.03 | 3.11 | 28.5 |

## How the economy should use it

These are proposals for the game's economy code, not things that exist:

1. **Opt-in per town**, like the economy beta. A town stores the profile id it was modeled on. Existing towns are never changed.
2. **Multipliers scale the game's own base values** (wage per shift, rent, shop prices, visitor arrivals). The game keeps its own coin amounts; the profile only says "1.14 times the usual wage".
3. **`townMix` seeds a new town's population**: how many residents are workers, children and elders, how many households own or rent.
4. **Nothing here is history.** A profile must never be used to write past transactions or balances into a save or the database.

## Test

`node scripts/test-real-towns.cjs` checks that separately published figures agree with each other (population ÷ households ≈ persons per household, population ÷ land area ≈ density, retail sales ÷ per-capita sales ≈ population), that the baseline's indices are exactly 1, that the towns rank as expected, that multipliers are clamped, and that town mixes are whole pigs that add up.
