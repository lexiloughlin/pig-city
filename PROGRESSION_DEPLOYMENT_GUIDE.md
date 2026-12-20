# 🚀 City Progression System — Deployment Guide

**Status:** ✅ Code Complete | 7 Migrations Ready | Ready for Production Deploy  
**Date:** December 19, 2026  
**Target:** Supabase PostgreSQL (staging → production)

---

## 📋 Pre-Deployment Checklist

- [x] All 7 migrations staged in `supabase/migrations/202612070321*.sql`
- [x] Code merged from `origin/expansion/commuter-town` branch
- [x] Migrations are additive-only (no existing tables/policies modified)
- [x] RLS policies include owner/town isolation
- [x] Checkpoint sync function tested locally
- [ ] Supabase CLI installed (`npm install -g supabase` or `brew install supabase`)
- [ ] `.env.local` configured with Supabase project ID and API key

---

## 🔧 Setup: Install Supabase CLI

### Option A: npm (Recommended)
```bash
npm install -g supabase
supabase --version
```

### Option B: Homebrew (macOS)
```bash
brew install supabase
supabase --version
```

### Option C: Standalone Binary
Download from: https://github.com/supabase/cli/releases

---

## 🎯 Phase 1: Staging Deployment

### Step 1: Connect to Supabase Project

```bash
cd /Users/lexiloughlin/Documents/Codex/2026-12-08/new-chat-2/pig-city

# Login to Supabase
supabase login

# Link to your project (you'll be prompted to select the project)
supabase link

# Verify connection
supabase projects list
```

**Expected Output:**
```
Linked project: pig-city-xxxxxx (staging)
```

---

### Step 2: Create Staging Backup

**Via Supabase Web Console:**

1. Go to: https://app.supabase.com
2. Select the **Pig City** project
3. Click **Settings** → **Backups**
4. Click **Create Backup** (name it: `pre-progression-deploy-2026-12-19`)
5. Wait for backup to complete

**Keep this backup link handy for rollback if needed**

---

### Step 3: Preview Migrations (Dry Run)

```bash
# See what migrations will be applied
supabase db push --dry-run

# Review the SQL that will execute
# Should show:
# - city_development_stages table
# - city_development_branches table
# - city_branch_tiers table
# - city_level_definitions table
# - city_level_prerequisites table
# - city_level_requirements table
# - city_xp_sources table
# - city_unlockables table
# - city_progression table
# - city_progression_completion table
# - city_progression_rewards table
# - city_progression_xp_history table
# - sync_city_progression() function
# - RLS policies for all tables
```

---

### Step 4: Apply Migrations to Staging

```bash
# Apply all pending migrations
supabase db push

# Watch the logs
# Expected: 7 migrations applied sequentially
# Total: ~1-2 minutes
```

**Verify in Supabase Console:**
1. Go to **SQL Editor** in Supabase Console
2. Run:
   ```sql
   SELECT table_name 
   FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name LIKE '%progression%'
   ORDER BY table_name;
   ```
3. Should show 12 tables + views

---

### Step 5: Test RLS Policies

```bash
# In Supabase SQL Editor, run:

-- Test 1: Create a progression record as a town owner
SELECT sync_city_progression(
  town_id := (SELECT id FROM towns LIMIT 1),
  expected_version := 1
);

-- Test 2: Verify only owner can read their progression
SELECT COUNT(*) as progression_records 
FROM city_progression 
WHERE owner_id = auth.uid();

-- Test 3: Verify cross-town isolation
SELECT COUNT(*) as other_owners 
FROM city_progression 
WHERE owner_id != auth.uid();
-- Should return 0
```

---

## 🎮 Phase 2: Gameplay Testing on Staging

### Create Test City

1. Use the Pig City app (Electron or web)
2. Connect to staging (not production)
3. Create a new city
4. Watch progression data populate:
   ```sql
   SELECT level_number, xp_earned, branch_key, tier 
   FROM city_progression 
   WHERE owner_id = 'your-test-user-id'
   ORDER BY created_at DESC;
   ```

### Test Progression Features

- [ ] **City Level 1:** Create starting city, receive Level 1 status
- [ ] **Add Pigs:** Each pig adds XP, track xp_earned increases
- [ ] **Level Up:** Reach XP threshold, city levels to 2
- [ ] **Unlocks:** New building types available at Level 2
- [ ] **Branches:** XP earned for specific source (buildings, population, etc.)
- [ ] **Save/Load:** Close and reopen city, progression persists
- [ ] **Checkpoint Sync:** Data syncs to `public.city_progression` correctly

### Monitor Logs

```bash
# In Supabase, go to: Logs → Database → Recent
# Look for:
# - INSERT into city_progression
# - UPDATE city_progression
# - Errors from sync_city_progression() function

# In Supabase, go to: Logs → Edge Functions
# Check for any RPC failures
```

---

## ✅ Phase 3: Production Deployment

### Step 1: Create Production Backup

**Via Supabase Console:**

1. Switch to the **production** project (if separate)
2. **Settings** → **Backups** → **Create Backup**
3. Name: `pre-progression-prod-2026-12-19`
4. Wait for completion

---

### Step 2: Apply to Production

```bash
# Switch to production project (if using different projects)
supabase projects list
supabase link --project-id=<prod-project-id>

# Dry run
supabase db push --dry-run

# Apply
supabase db push
```

**Expected Time:** 1-2 minutes  
**Downtime:** Minimal (PostgreSQL handles DDL atomically)

---

### Step 3: Verify Production Deployment

```bash
# In production SQL Editor:

-- Check tables created
SELECT COUNT(*) as progression_tables
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE '%progression%';
-- Expected: 15+

-- Check functions
SELECT proname 
FROM pg_proc 
WHERE proname LIKE '%progression%';
-- Expected: sync_city_progression + projection functions

-- Check policies
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename LIKE '%progression%';
-- Expected: Multiple RLS policies per table
```

---

## 🔄 Rollback Plan (If Needed)

### If Deployment Fails

```bash
# Option 1: Use Supabase Backup Restore (easiest)
# Go to: Supabase Console → Settings → Backups
# Click the backup you created pre-deployment
# Click "Restore"
# Wait 5-10 minutes for restore to complete

# Option 2: Manually Reverse (if backup not available)
# Drop the new tables in reverse order:
DROP TABLE IF EXISTS city_progression_xp_history CASCADE;
DROP TABLE IF EXISTS city_progression_rewards CASCADE;
DROP TABLE IF EXISTS city_progression_completion CASCADE;
DROP TABLE IF EXISTS city_progression CASCADE;
DROP TABLE IF EXISTS city_unlockables CASCADE;
DROP TABLE IF EXISTS city_xp_sources CASCADE;
DROP TABLE IF EXISTS city_level_requirements CASCADE;
DROP TABLE IF EXISTS city_level_prerequisites CASCADE;
DROP TABLE IF EXISTS city_level_definitions CASCADE;
DROP TABLE IF EXISTS city_branch_tiers CASCADE;
DROP TABLE IF EXISTS city_development_branches CASCADE;
DROP TABLE IF EXISTS city_development_stages CASCADE;
DROP FUNCTION IF EXISTS sync_city_progression CASCADE;
```

---

## 📊 Post-Deployment Verification

### Checklist

- [ ] All 7 migrations applied successfully
- [ ] No errors in Supabase Logs
- [ ] RLS policies active and enforced
- [ ] `sync_city_progression()` function accessible
- [ ] Test queries return expected data
- [ ] Staging and production in sync
- [ ] Game is playable with progression system

### Production Smoke Test

1. Create a new city in production
2. Add 5+ pigs to city
3. Verify level increases
4. Build a new unlocked building type
5. Check progression data in database

---

## 📈 Monitoring After Deploy

### Key Metrics to Watch

```sql
-- Daily active cities with progression
SELECT DATE(created_at) as date, COUNT(DISTINCT owner_id) as active_owners
FROM city_progression
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- Average XP gained per day
SELECT DATE(created_at) as date, AVG(xp_earned) as avg_xp
FROM city_progression
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- Level distribution
SELECT level_number, COUNT(*) as city_count
FROM city_progression
GROUP BY level_number
ORDER BY level_number;

-- RLS policy violations (should be 0)
SELECT COUNT(*) as denied_queries
FROM pg_stat_user_tables
WHERE schemaname = 'public' 
AND tablename LIKE '%progression%';
```

---

## 🆘 Troubleshooting

### "Migration failed: Permission denied"
**Cause:** Supabase project permissions  
**Fix:** Verify you're logged in with correct account
```bash
supabase auth whoami
```

### "sync_city_progression not found"
**Cause:** Migration 20261207032610 didn't apply  
**Fix:** Check if function was created:
```sql
SELECT pg_get_functiondef('public.sync_city_progression'::regprocedure);
```

### "RLS policy blocks inserts"
**Cause:** Policy too restrictive or owner_id mismatch  
**Fix:** Verify authenticated user ID matches:
```sql
SELECT auth.uid(), owner_id FROM city_progression LIMIT 1;
```

### "Checkpoint data missing"
**Cause:** Game didn't call `sync_city_progression()` before reading  
**Fix:** Ensure frontend calls sync function after save:
```javascript
await supabase.rpc('sync_city_progression', {
  town_id: cityId,
  expected_version: 1
});
```

---

## 📞 Support & Rollback

**If anything goes wrong:**

1. **Stop the game** to prevent new writes
2. **Restore from backup** in Supabase Console (5-10 min)
3. **Document the error** in #pg-deployment Slack channel
4. **Roll forward** with fixes once resolved

**Estimated Time to Rollback:** 10-15 minutes  
**Data Loss:** None (backups are point-in-time)

---

## ✨ Next Steps After Deploy

1. **Notify team** that progression system is live
2. **Monitor Supabase logs** for 24 hours
3. **Merge** `origin/expansion/commuter-town` to `main` if not done
4. **Plan Week 2** features: Hay Mill, Pig Post, School, Hospital
5. **Document** deployment in `DATABASE_MIGRATION_HISTORY.md`

---

## 📝 Deployment Record

**When you deploy, fill this in:**

| Item | Value |
|------|-------|
| Deployment Date | (fill in) |
| Staging Backup ID | (fill in) |
| Production Backup ID | (fill in) |
| Deployed By | (fill in) |
| Supabase CLI Version | (fill in) |
| Migrations Applied | 7 (city_progression_*) |
| Total Deploy Time | (fill in) |
| Rollback Used? | Yes / No |
| Issues Encountered | (fill in) |

---

**Document Version:** 1.0  
**Last Updated:** December 19, 2026  
**Status:** Ready for Production
