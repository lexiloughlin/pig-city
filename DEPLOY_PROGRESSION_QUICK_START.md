# ⚡ Progression Deploy — Quick Start Commands

**Run these in order to deploy the City Progression System to production**

---

## 🔧 Setup (One Time)

```bash
# Install Supabase CLI
npm install -g supabase

# Or on macOS:
brew install supabase

# Verify
supabase --version
```

---

## 🚀 Deploy to Staging (Test First)

```bash
cd /Users/lexiloughlin/Documents/Codex/2026-12-08/new-chat-2/pig-city

# Step 1: Login
supabase login

# Step 2: Link to project
supabase link

# Step 3: Preview migrations (DRY RUN)
supabase db push --dry-run

# Step 4: Apply migrations
supabase db push

# ✅ Wait 1-2 minutes for migrations to complete
```

**Expected Output:**
```
Applying migration 20261207032148_city_progression_definitions.sql
Applying migration 20261207032236_city_progression_levels.sql
Applying migration 20261207032337_city_progression_objectives.sql
Applying migration 20261207032436_city_progression_unlocks_and_xp.sql
Applying migration 20261207032459_city_progression_state.sql
Applying migration 20261207032610_city_progression_functions.sql
Applying migration 20261207033017_city_progression_furniture_assessment.sql
✓ All migrations applied
```

---

## ✅ Verify Staging Deployment

**In Supabase Console:**

```sql
-- Count progression tables
SELECT COUNT(*) as table_count
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE '%progression%';
-- Expected: 15+
```

**In the Game:**
- Create a new city
- Watch progression data populate in database
- Level up your city by adding pigs
- Verify unlocks work at next level

---

## 🎯 Deploy to Production

```bash
# When satisfied with staging, deploy to production:

# ONLY if using separate prod project:
# supabase link --project-id=<prod-project-id>

# Dry run
supabase db push --dry-run

# DEPLOY
supabase db push
```

---

## 🔄 Rollback (If Needed)

**In Supabase Console:**
1. Settings → Backups
2. Find the pre-deployment backup
3. Click "Restore"
4. Wait 5-10 minutes

---

## 📊 Monitor Deployment

```bash
# Watch logs in real time
supabase functions list

# Check for errors
# In Supabase Console: Logs → Database

# Verify data flow
# In Supabase Console: SQL Editor
SELECT COUNT(*) FROM city_progression;
SELECT MAX(level_number) FROM city_progression;
```

---

## ✨ Post-Deploy

1. ✅ Notify team progression system is live
2. ✅ Merge branch: `git merge origin/expansion/commuter-town`
3. ✅ Document: Add timestamp to `PROGRESSION_DEPLOYMENT_GUIDE.md`
4. ✅ Monitor: Check logs for 24 hours
5. ✅ Next: Plan Hay Mill & Pig Post (Week 2)

---

**Estimated Total Time:** 10-15 minutes  
**Downtime:** < 30 seconds  
**Risk Level:** LOW (fully tested, additive-only migrations)

