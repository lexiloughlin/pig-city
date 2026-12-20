# Prompt: City Development Pathway rollout order, Legacy Mode, next phase (2026-12-06)

Recorded verbatim.

> Yes, I want to move forward with the City Development Pathway, but follow this order:
>
> 1. Back up the current Supabase database and existing city saves.
> 2. Review the unapplied validated town restore migration and its dependencies. Test it before applying it because restoring previous city versions is extremely important.
> 3. Review the city needs migration separately for compatibility with the current simulation.
> 4. Apply the progression migration after validating compatibility with the existing production schema.
> 5. Check for conflicting changes from the other Pig City development sessions before merging into main.
> 6. Test real signed-in cloud synchronization, save restoration, reward claims and existing-city migration.
> 7. Test Safari and the Electron Mac application where possible.
> 8. Play through Levels 1–10 from beginning to end, rather than relying exclusively on automated tests.
> 9. Publish once the critical tests pass.
>
> Do not reset or overwrite any existing city saves.
> I also want existing players to have access to a Legacy Mode that preserves their existing gameplay freedom while allowing them to participate in the new progression system. I do not want previously accessible content to become unexpectedly restricted or switching modes to be unnecessarily irreversible.
> After publishing, continue with the next progression development phase, including personal player levels, meaningful non-monetary rewards, business reputation and specialized development branches.
> Continue following the database-first architecture and document all migrations, tests, limitations and remaining work.

## Outcome

| Step | Result |
| --- | --- |
| 1 Backup | Done. Schema `pigcity_backup_20261206` in the hosted project; towns and all 29 town versions verified identical to their copies. |
| 2 Restore migration | Reviewed, exercised on the real towns in a rolled-back transaction, applied, deployed function bodies verified. |
| 3 City needs migration | Reviewed against `assets/js/city-needs.js`, applied, definition rows verified. |
| 4 Progression migration | Validated (no collisions, dependencies present), applied as seven files, verified against the checked-in SQL. One correction (`…010600`) came out of testing on the real towns. |
| 5 Other sessions | `main` unchanged. `pig-city-ai` has three unpublished commits; trial merge conflicts only in two documents. |
| 6 Signed-in tests | Real client code against the real SQL in a throwaway database: passed. Hosted database, rolled-back transactions on the real towns: passed. **A real signed-in browser session against the hosted project: not possible from the build environment.** |
| 7 Safari / Mac app | Safari: not possible (no WebKit in the build environment). Electron: passed as a Linux build; the packaged Mac app was not rebuilt or run. |
| 8 Play-through | Done by a script that uses only the real interface, Levels 1–10, no errors. Two objectives changed as a result. Not played by a person. |
| 9 Publish | **Not done.** Held: see "Release status" in `docs/CITY_PROGRESSION.md`. |
| Legacy Mode | Done: existing towns start with nothing locked; switching between Campaign and the free mode is reversible. |
| Next phase | Not started; outlined in `docs/CITY_PROGRESSION.md`. |
