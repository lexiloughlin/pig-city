# 📊 Unfinished Development: Visual Branch & Feature Map

**Quick reference for branch-to-feature mapping**

---

## 🌳 Branch Organization Tree

```
main (feature/beach-resort currently checked out)
├── DEPLOYED & WORKING
│   ├── Cloud save system (Nov 3)
│   ├── Gameplay events & tracking (Nov 13)
│   ├── Main pig character system (Dec 2)
│   ├── City needs (basic) (Dec 7)
│   ├── Clover Coast island (Dec 8)
│   ├── Mayor decisions (locally) (Dec 8)
│   ├── Island unlocks by tier (Dec 8)
│   └── Coin rewards (Dec 8)
│
├── 🔴 UNMERGED - TIER 1 (Deploy This Week)
│   ├── origin/claude/corporate-towers (1 commit)
│   │   ├── 30 corporate office buildings
│   │   ├── Workplace interiors
│   │   └── Migration: 20261208070000_corporate_towers.sql ✅
│   │
│   └── origin/expansion/commuter-town (7 commits)
│       ├── City progression system (L1-50)
│       ├── City Journey (L1-10 arc)
│       ├── Commuter Town island
│       ├── 6 migrations ✅ (needs staging test)
│       └── Unlocks & economic scaling
│
├── 🟡 UNMERGED - TIER 2 (Design & Deploy Next 2 Weeks)
│   ├── origin/pig-city-ai (3 commits)
│   │   ├── Hay Mill production building
│   │   ├── Pig Post mail system
│   │   ├── Workplace interiors
│   │   └── Needs: 2 migration files (designed, not checked in)
│   │
│   ├── origin/pig-school (13 commits)
│   │   ├── Pig School building & system
│   │   ├── Pig Hospital & ambulance service
│   │   ├── Power Grid infrastructure
│   │   ├── Daily Wheek integration
│   │   ├── Main pig enhancements
│   │   └── Needs: 3-4 migration files (designed, not checked in)
│   │
│   ├── apartments (local) (4 commits)
│   │   ├── Wheek Heights Apartments building
│   │   ├── 8 apartment units per tower
│   │   ├── Apartment furnishing system
│   │   └── Needs: 1 migration file (drafted, not checked in)
│   │
│   └── origin/apartments (4 commits)
│       └── Same as above (remote copy)
│
├── 🔵 PARTIAL/COSMETIC (Low Priority)
│   ├── origin/interiors/cohesive-furniture (1 commit)
│   │   ├── Unified interior design system
│   │   ├── Legacy furniture refresh
│   │   └── Starter furniture sets
│   │
│   ├── origin/feature/mayor-town-hall (1 commit)
│   │   ├── Mayor's office expansion
│   │   ├── Public works planning
│   │   └── Citizen grievances framework
│   │
│   └── origin/feature/share-city-and-audio-controls
│       └── Sharing & audio features
│
├── 📚 BACKUP/CHECKPOINT (Read-Only Archives)
│   ├── origin/backup/pre-economy-beta-2026-12-01
│   │   └── Full game state before economy changes
│   │
│   └── origin/checkpoint/2026-12-01-before-ai-and-main-pig
│       └── Checkpoint before major AI features
│
├── 📖 DOCUMENTATION & MERGED
│   ├── origin/class/business-review ✅ (merged)
│   ├── origin/class-rag-citations ✅ (merged)
│   ├── origin/city-development-pathway (documentation)
│   ├── origin/codex/pig-city-roadmap (documentation)
│   └── origin/cleanup-fixes (merged/integrated)
│
└── 🔮 FUTURE/EXPERIMENTAL
    ├── origin/economy/phase7-accounting
    ├── origin/pig-city-ai (also contains actual features!)
    ├── origin/pig-hospital (hospital branch - merge to pig-school)
    ├── origin/pig-school (also hospital + power grid!)
    ├── origin/power-grid
    ├── origin/performance/large-city-responsiveness
    └── origin/local-city
```

---

## 📋 Feature-to-Branch Mapping

### By Implementation Status

| Feature | Branch | Commits | Implementation | DB Schema | Cloud Ready | Priority |
|---------|--------|---------|-----------------|-----------|-------------|----------|
| **City Progression (L1-50)** | `expansion/commuter-town` | 7 | ✅ DONE | ✅ 6 files | ⚠️ Staging | 🟢 HIGH |
| **Corporate Towers** | `claude/corporate-towers` | 1 | ✅ DONE | ✅ 1 file | ✅ Ready | 🟢 HIGH |
| **Hay Mill** | `pig-city-ai` | 3 | ✅ DONE | ❌ Design | ⚠️ Needs migration | 🟡 MED |
| **Pig Post** | `pig-city-ai` | 3 | ✅ DONE | ❌ Design | ⚠️ Needs migration | 🟡 MED |
| **Pig School** | `pig-school` | 13 | ✅ DONE | ❌ Design | ⚠️ Needs migration | 🟡 MED |
| **Pig Hospital** | `pig-school` | (included) | ✅ DONE | ❌ Design | ⚠️ Needs migration | 🟡 MED |
| **Power Grid** | `pig-school` | (included) | ✅ DONE | ❌ Design | ⚠️ Needs migration | 🟡 MED |
| **Apartments** | `apartments` | 4 | ⚠️ PARTIAL | ⚠️ Drafted | ⚠️ Needs migration | 🟡 MED |
| **Interior Overhaul** | `interiors/cohesive-furniture` | 1 | ⚠️ PARTIAL | ✅ Checkpoint | ✅ Mergeable | 🔵 LOW |
| **Commuter Town** | `expansion/commuter-town` | 7 | ⚠️ PARTIAL | ✅ Partial | ⚠️ Needs review | 🔵 LOW |
| **Mayor Town Hall** | `feature/mayor-town-hall` | 1 | ⚠️ PARTIAL | ✅ Partial | ⚠️ Partial | 🔵 LOW |
| **SQL Chat Security** | Stash | n/a | ✅ DONE | N/A | ✅ Ready | 🟢 HIGH |

---

## 🗂️ Migrations Status Matrix

### Ready to Deploy (Tested Locally)

```
✅ City Progression (6 files, complete chain)
   - 20261207032148_city_progression_definitions.sql
   - 20261207032236_city_progression_levels.sql
   - 20261207032337_city_progression_objectives.sql
   - 20261207032436_city_progression_unlocks_and_xp.sql
   - 20261207032459_city_progression_state.sql
   - 20261207032610_city_progression_functions.sql
   Status: Verified on PGlite, ready for staging

✅ Corporate Towers (1 file)
   - 20261208070000_corporate_towers.sql
   Status: Verified, ready to deploy

✅ Mayor Decisions (1 file)
   - 20261208173948_mayor_decisions.sql
   Status: Checkpoint projection, ready

✅ Economic Tiers (2 files)
   - 20261208140000_economic_tier_definitions.sql
   - 20261208140100_economic_city_needs.sql
   Status: Verified, ready for staging
```

### Need Design → Migration

```
⚠️ Hay Mill & Pig Post (2 files needed)
   Tables: hay_mill_production, pig_mail_messages, pig_mail_delivery_history
   Status: Code done, need to create migrations

⚠️ Pig School (3 files needed)
   Tables: pig_school_students, pig_school_classes, pig_school_attendance
   Status: Code done, need to create migrations

⚠️ Pig Hospital (1+ files needed)
   Tables: pig_hospital_patients, pig_hospital_ambulance_calls
   Status: Code done, need to create migrations

⚠️ Power Grid (1+ files needed)
   Tables: pig_power_infrastructure, pig_power_consumption
   Status: Code done, need to create migrations

⚠️ Apartments (1 file needed)
   Tables: pig_apartments_towers, pig_apartments_units
   Status: Code partial, need to design & create migrations
```

### Already Deployed

```
✅ Cloud saves (Nov 3, 2026)
✅ Account system (Nov 5, 2026)
✅ Pig tracking (Nov 10, 2026)
✅ Gameplay events (Nov 13, 2026)
✅ City snapshots (Nov 15, 2026)
✅ Resource normalization (Nov 26, 2026)
✅ Main pig characters (Dec 2, 2026)
✅ Town restoration (Dec 7, 2026)
✅ City needs (Dec 7, 2026)
✅ Clover Coast (Dec 8, 2026) ⚠️ Staging only
✅ SQL Chat (Dec 8, 2026) ⚠️ Staging only
✅ RAG Assistant (Dec 8, 2026) ⚠️ Staging only
✅ Account registry (Dec 8, 2026) ⚠️ Staging only
```

---

## 🎯 Recommended Merge Order

**Follow this sequence to minimize conflicts:**

```
Week 1 (Days 1-5)
│
├─ Merge #1: SQL Chat security fixes from stash
│  └─ Time: 1-2 hours
│  └─ Impact: Improved security (non-blocking)
│  └─ Conflict risk: 🟢 NONE
│
└─ Merge #2: origin/claude/corporate-towers
   └─ Time: 1-2 days
   └─ Deploy migration to staging/production
   └─ Conflict risk: 🟢 NONE

Week 2 (Days 6-10)
│
└─ Merge #3: origin/expansion/commuter-town
   └─ Time: 2-3 days (city progression core)
   └─ Deploy 6 migrations to staging
   └─ Test thoroughly before production
   └─ Conflict risk: 🟡 MEDIUM (checkpoint structure)

Week 3 (Days 11-15)
│
├─ Branch #4a: origin/pig-city-ai
│  └─ Merge for Hay Mill & Pig Post code
│  └─ Create migrations in separate branch
│  └─ Conflict risk: 🟢 LOW
│
└─ Branch #4b: origin/pig-school
   └─ Merge for School + Hospital + Power code
   └─ Create migrations in separate branch
   └─ Conflict risk: 🟡 MEDIUM (city needs integration)

Week 4 (Days 16-20)
│
└─ Branch #5: apartments
   └─ Merge apartment code
   └─ Create migration
   └─ Test housing integration
   └─ Conflict risk: 🟡 MEDIUM (housing system)

Later (Optional)
│
├─ Branch #6: origin/interiors/cohesive-furniture
│  └─ Cosmetic furniture update
│  └─ Conflict risk: 🟢 LOW
│
├─ Branch #7: origin/feature/mayor-town-hall
│  └─ Mayor system expansion
│  └─ Conflict risk: 🔵 LOW (after progression)
│
└─ Branch #8: origin/expansion/commuter-town (phase 2)
   └─ Commuter mechanics (after progression)
   └─ Conflict risk: 🟡 MEDIUM (architecture review first)
```

---

## 🚦 State Machine for Each Feature

As you work on each feature, track it through this state machine:

```
START
  ↓
[Code on branch] ← Feature exists, isolated
  ↓
[Local test] ← Gameplay works in development
  ↓
[Design migration] ← Schema finalized (if needed)
  ↓
[Test migration locally] ← Runs on PGlite without errors
  ↓
[Merge to main] ← Code on main branch
  ↓
[Deploy to staging] ← Migration applied, features visible
  ↓
[Test on staging] ← Cross-device, gameplay, edge cases
  ↓
[Deploy to production] ← Backup, deploy, monitor
  ↓
[Test production] ← Real players, 24-hour monitoring
  ↓
[Document] ← Update ERD, architecture, feature list
  ↓
COMPLETE ✅
```

---

## 📊 Current Progress (Rough Estimate)

```
Code Implementation:    ████████████████████ 90%
  (Most features have full gameplay code)

Database Migrations:    ███████░░░░░░░░░░░░░ 35%
  (Some migrations done, rest need design)

Cloud Deployment:       ███░░░░░░░░░░░░░░░░░ 15%
  (Only staging-level features deployed)

Testing Complete:       ██░░░░░░░░░░░░░░░░░░ 10%
  (Local testing done, cloud testing pending)

Documentation:          ████░░░░░░░░░░░░░░░░ 20%
  (Audit created, full docs pending)

Production Ready:       █░░░░░░░░░░░░░░░░░░░  5%
  (Only existing features production-ready)
```

---

## 🎲 Risk Assessment by Branch

| Branch | Code Risk | Integration Risk | Cloud Risk | Testing Risk | Recommendation |
|--------|-----------|------------------|-----------|--------------|-----------------|
| `corporate-towers` | 🟢 LOW | 🟢 LOW | 🟢 LOW | 🟢 LOW | **Merge now** |
| `expansion/commuter-town` | 🟢 LOW | 🟡 MEDIUM | 🟡 MEDIUM | 🟡 MEDIUM | Merge after staging test |
| `pig-city-ai` | 🟢 LOW | 🟢 LOW | 🔵 NO MIGRATION | 🟢 LOW | Needs migration design first |
| `pig-school` | 🟡 MEDIUM | 🟡 MEDIUM | 🔵 NO MIGRATION | 🟡 MEDIUM | Largest, needs careful review |
| `apartments` | 🟡 MEDIUM | 🟡 MEDIUM | 🔵 NO MIGRATION | 🟡 MEDIUM | Needs completion & migration |
| `interiors/cohesive-furniture` | 🟢 LOW | 🟢 LOW | 🟢 LOW (checkpoint) | 🟢 LOW | Can merge anytime |
| `feature/mayor-town-hall` | 🟢 LOW | 🟡 MEDIUM | ✅ PARTIAL | 🟡 MEDIUM | Depends on progression |

---

## 🔗 Dependency Chain

What needs to be deployed before what:

```
City Progression (L1-10)
  └─ Required for: Commuter Town, economic scaling
  └─ Depends on: Nothing
  └─ Suggested order: Deploy 1st (days 6-10)

Corporate Towers
  └─ Required for: Nothing
  └─ Depends on: Nothing
  └─ Suggested order: Deploy 1st (days 1-5) - quick win

Hay Mill & Pig Post
  └─ Required for: Production chain (future)
  └─ Depends on: Nothing
  └─ Suggested order: Deploy 2nd (days 11-15)

Pig School + Hospital + Power
  └─ Required for: Education track (future)
  └─ Depends on: City Progression (optional, for integration)
  └─ Suggested order: Deploy 3rd (days 16-25)

Apartments
  └─ Required for: Nothing (nice-to-have)
  └─ Depends on: Nothing
  └─ Suggested order: Deploy 4th (days 26-30)

Commuter Town
  └─ Required for: Nothing (phase 2)
  └─ Depends on: City Progression ⚠️ Needs architectural review
  └─ Suggested order: Deploy 5th (after review)
```

---

## ✅ Final Checklist Before Merging

For EACH branch before merging to main:

```
Preparation
  [ ] Read UNFINISHED_DEVELOPMENT_AUDIT.md for this feature
  [ ] Check git diff for conflicts
  [ ] Review all file changes
  [ ] Understand database schema (if any)

Local Testing
  [ ] npm test passes
  [ ] Game loads and runs
  [ ] Feature works as intended
  [ ] Save/load cycle works
  [ ] No page errors in console

Migration (if applicable)
  [ ] Migration file exists and is versioned
  [ ] SQL syntax is correct (review carefully)
  [ ] Tested on local PGlite
  [ ] RLS policies reviewed
  [ ] Backward compatibility with old saves

Final Steps
  [ ] Create feature branch from main
  [ ] Merge feature into branch
  [ ] Run full test suite
  [ ] Merge to main
  [ ] Push to origin
  [ ] Create PR if needed
  [ ] After merge: deploy migration (staging first!)
```

---

**Last Updated:** December 8, 2026  
**Maintained:** Per UNFINISHED_DEVELOPMENT_AUDIT.md  
**Reference:** See IMMEDIATE_ACTIONS.md for quick start
