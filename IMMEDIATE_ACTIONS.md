# ⚡ Unfinished Work: Immediate Action Checklist

**Use this to guide your next coding sessions**

---

## ✅ TODAY: Apply Security Fixes (1-2 Hours)

```bash
# Step 1: See what's stashed
git stash list
# Output: stash@{0}: On main: SQL Chat fixes before beach resort

# Step 2: Pop the stash
git stash pop

# Step 3: Review changes
git status
# Should show changes in:
# - city_manager/core/sql_chat.py
# - city_manager/tests/test_app_logic.py

# Step 4: Run tests (verify they pass)
cd city_manager
pytest tests/test_app_logic.py -v
# Expected: test_chat_rejects_a_conversation_for_another_city_or_player PASSES

# Step 5: Commit the fixes
git add .
git commit -m "feat: SQL Chat conversation ownership validation and rate limiting"
git push origin main
```

**Expected outcome:** ✅ Security improvements merged to main

---

## 📋 THIS WEEK: Choose Your First Major Feature

### Option A: Corporate Towers (1-2 days)
```bash
# Fast deployment path
git checkout origin/claude/corporate-towers
git diff main -- supabase/migrations/20261208070000_corporate_towers.sql
# Review: Yes? Ready to merge

# Then:
git checkout main
git merge origin/claude/corporate-towers
# Deploy migration and test
```

### Option B: City Progression (2-3 days)
```bash
# Foundations for game expansion
git checkout origin/expansion/commuter-town
git diff main -- supabase/migrations/202612070321*.sql
# Review: 6 migration files
# Plan: 2-3 day deployment to staging

# Then follow RECOVERY_STRATEGY.md Week 2 plan
```

---

## 🔍 REVIEW THESE FILES FIRST

Read in order (each is under 2 KB):

1. **This file** (you're reading it!) ✅
2. `UNFINISHED_DEVELOPMENT_AUDIT.md` - Full audit with all 14 features
3. `RECOVERY_STRATEGY.md` - Week-by-week deployment plan
4. `FEATURE_IMPLEMENTATION_CHECKLIST.md` - Feature completion gates
5. `DATABASE_MIGRATION_HISTORY.md` - What's deployed, what's pending

**Time required:** 30 minutes total

---

## 🎮 CURRENT STATUS ON MAIN BRANCH

What's already deployed and working:

✅ **Cloud-Based (Production Ready)**
- City save system
- Account system  
- Pig tracking
- Main pig character system
- Gameplay events/telemetry
- Cloud save snapshots
- Town restoration
- City needs system (basic)
- SQL Chat (staging only)
- RAG assistant (staging only)
- Clover Coast island
- Town account registry

✅ **Local-Only (Checkpoint-Based)**
- Mayor decisions system (housing, taxes, supplies)
- Island unlocks by tier
- Coin reward system
- Economic scaling

❌ **Not Yet Started**
- Full player-facing progression UI
- Commuter mechanics
- Extensive school/hospital/power systems
- Full apartment assignment system

---

## 🚦 BRANCH STATUS LEGEND

When you do `git branch -a`, interpret like this:

```
✅ Ready to merge
  → origin/claude/corporate-towers
  → origin/expansion/commuter-town (needs review)

⚠️ Partial/Needs work
  → apartments (local branch)
  → origin/apartments (remote)
  
🔵 For reference/backup
  → origin/backup/pre-economy-beta-2026-12-01
  → origin/checkpoint/2026-12-01-before-ai-and-main-pig

📚 Documentation/Complete
  → origin/class/business-review (merged)
  → origin/class-rag-citations (merged)
```

---

## ⚠️ CRITICAL REMINDERS

**ALWAYS DO:**
- ✅ Read the audit before merging any branch
- ✅ Test migrations on PGlite before cloud
- ✅ Backup Supabase before deploying migrations
- ✅ Test save/load after any schema change
- ✅ Check cross-device sync works

**NEVER DO:**
- ❌ Delete any branches (they're your code archive)
- ❌ Reset git history or rewrite commits
- ❌ Deploy migrations without testing
- ❌ Skip the FEATURE_IMPLEMENTATION_CHECKLIST gates
- ❌ Modify existing player saves without understanding impact

---

## 🎯 NEXT PRIORITIES (In Order)

### This Month (Do First)
1. ✅ Apply SQL Chat security fixes from stash (1-2 hours) [DO TODAY]
2. ✅ Deploy Corporate Towers (1-2 days) [DO THIS WEEK]
3. ✅ Deploy City Progression System (2-3 days) [NEXT WEEK]

### Next Month (Then Do)
4. Schema design for Hay Mill & Pig Post (3-4 days)
5. Schema design for School/Hospital/Power (5-7 days)
6. Schema design for Apartments (2-3 days)
7. Deploy each with testing (2-3 days per feature)

### Following Month (Last)
8. Evaluate Commuter Town architecture (2-3 days)
9. Remaining cosmetic/nice-to-have features

---

## 📂 KEY FILES TO BOOKMARK

**Keep these tabs open:**

1. `UNFINISHED_DEVELOPMENT_AUDIT.md` - Your reference document
2. `RECOVERY_STRATEGY.md` - Week-by-week execution plan
3. `FEATURE_IMPLEMENTATION_CHECKLIST.md` - Completion gates
4. `.github/workflows/` - Testing automation
5. `supabase/migrations/` - All migrations (checked in and pending)

---

## 💡 QUICK FACTS

- **14 unfinished features** (all code saved)
- **25 development branches** (all recoverable)
- **10+ migrations ready** (need cloud testing)
- **0 player saves lost** (all protected)
- **1 git stash** (security fixes, ready to apply)

---

## ❓ COMMON QUESTIONS

**Q: Will merging branches break my current game?**
A: No. Main branch is stable. Features are on separate branches.

**Q: Can I undo a merge?**
A: Yes. Use: `git revert -m 1 <commit-hash>` or `git reset --hard <before-merge-commit>`

**Q: What if staging deployment fails?**
A: Restore backup, investigate, test locally, re-deploy. See RECOVERY_STRATEGY.md rollback section.

**Q: How long does full recovery take?**
A: 4-5 weeks total if done sequentially. 2-3 weeks if done in parallel with smaller team.

**Q: Do I need to delete old branches?**
A: NO. Keep them. They're your code archive and can be referenced later.

**Q: What about the Commuter Town feature?**
A: It's ready but needs architectural review first. See UNFINISHED_DEVELOPMENT_AUDIT.md for details.

---

## 📞 IF SOMETHING GOES WRONG

1. **Code merge conflict?**
   - See: `git status`
   - Resolve in editor
   - `git add .` then `git commit`

2. **Migration error?**
   - See: `supabase/migrations/` for the SQL
   - Test on local PGlite: `psql -d pig_city < migration_file.sql`
   - Fix and re-test

3. **Cloud deployment failed?**
   - Check: Supabase logs/error messages
   - Restore: Latest backup
   - Review: What went wrong
   - Fix: Address root cause
   - Retry: After local testing

4. **Game won't load after merge?**
   - Check: Browser console for errors
   - Run: `npm test` to verify code
   - If needed: `git revert <commit>` to undo merge
   - Investigate: What changed

---

## 🚀 RECOMMENDED WORKFLOW

Each development session:

1. **Start**
   - `git status` (check clean)
   - `git pull origin main` (stay updated)

2. **Choose task**
   - Refer to this checklist
   - Pick next priority

3. **Create branch**
   - `git checkout -b task/description`
   - Make changes
   - `git add .` and `git commit`

4. **Test before merge**
   - Run: `npm test`
   - Play: Test gameplay
   - If migration: Test on PGlite

5. **Merge to main**
   - `git checkout main`
   - `git merge task/description`
   - `git push origin main`

6. **Deploy to staging (if applicable)**
   - Use Supabase CLI or web console
   - Test thoroughly
   - Monitor logs

7. **Promote to production**
   - Only after staging verified
   - Create backup first
   - Monitor for 24 hours

---

## 📊 PROGRESS TRACKING

As you complete features, update this mental model:

```
Week 1: ████░░░░░░  10% (security fixes + corporate towers)
Week 2: ████████░░  40% (city progression deployed)
Week 3: ██████████  60% (hay mill + pig post schemas done)
Week 4: ████████████ 80% (school/hospital/power deployed)
Week 5: ████████████ 100% (apartments + final testing)
```

---

## 🎓 LEARNING RESOURCES

If you need to understand something:

- **ERD/Schema:** `MASTER_ERD.md` and `DATA_DICTIONARY.md`
- **Economy:** `ECONOMY_CONFIGURATION.md`
- **Migrations:** `DATABASE_MIGRATION_HISTORY.md`
- **Dependencies:** `FEATURE_DEPENDENCIES.md`
- **Coverage:** `DATABASE_COVERAGE_AUDIT.md`

---

## ✨ YOU'VE GOT THIS

You have:
- ✅ All code preserved (no loss)
- ✅ Clear priorities (start with security + towers)
- ✅ Detailed plan (week-by-week roadmap)
- ✅ Testing procedures (verified safe)
- ✅ Rollback procedures (if needed)

**Start with:**
1. Apply stashed security fixes (today, 1-2 hours)
2. Read `UNFINISHED_DEVELOPMENT_AUDIT.md` (tonight, 30 min)
3. Merge corporate towers branch (tomorrow, 1-2 hours)
4. Plan City Progression deployment (this week, 2-3 days)

Good luck! 🚀

---

**Last Updated:** December 8, 2026  
**Maintained:** Per UNFINISHED_DEVELOPMENT_AUDIT.md  
**Questions?** See RECOVERY_STRATEGY.md for detailed procedures
