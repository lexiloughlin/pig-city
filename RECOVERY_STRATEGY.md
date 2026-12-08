# 🚀 Unfinished Development Recovery Strategy

**Purpose:** Actionable plan to safely recover, test, and deploy unfinished features  
**Timeline:** 4-5 weeks for complete recovery  
**Risk Level:** LOW (all code preserved, no overwrites, careful testing)

---

## ✅ Week 1: Foundation & Security (Days 1-5)

### Day 1: Apply Security Fixes & Set Up Testing

**Stashed Work:** SQL Chat security improvements

```bash
# Step 1: Pop and apply stash
git stash pop

# Step 2: Test the security fixes
npm test -- test_app_logic  # Run python tests
# Expected: test_chat_rejects_a_conversation_for_another_city_or_player passes

# Step 3: Create feature branch
git checkout -b fix/sql-chat-security
git add city_manager/core/sql_chat.py city_manager/tests/test_app_logic.py
git commit -m "feat: SQL Chat conversation ownership validation and rate limiting fixes"

# Step 4: Create pull request for review
# Then merge to main
```

**Deliverable:** ✅ Security fixes applied, tested, and merged

---

### Days 2-3: Corporate Towers (Quick Win)

**Branch:** `origin/claude/corporate-towers` (1 commit, migration included)

```bash
# Step 1: Review changes
git checkout origin/claude/corporate-towers
git diff main -- assets/js/corporate-towers.js

# Step 2: Test locally
npm test  # Run game tests
# Check: Corporate towers render, jobs available, interior system works

# Step 3: Review migration
cat supabase/migrations/20261208070000_corporate_towers.sql
# Verify: RLS policies, indexes, grants

# Step 4: Test migration on local PGlite
psql -d pig_city < supabase/migrations/20261208070000_corporate_towers.sql
# Verify: Tables created, no errors, permissions set

# Step 5: Merge to main
git checkout main
git merge origin/claude/corporate-towers --no-ff -m "feat: add 30 corporate tower buildings"

# Step 6: Deploy migration to staging
# (Use Supabase CLI or web console)
supabase db push --dry-run
# Review changes
supabase db push
# Verify in Supabase dashboard

# Step 7: Test in production
# Play through: build a corporate tower, check interior system
```

**Deliverable:** ✅ Corporate towers merged and deployed

---

### Days 4-5: City Progression Review & Planning

**Branch:** `origin/expansion/commuter-town` (includes City Journey implementation)

**Task:** Comprehensive migration review

```bash
# Step 1: Review all 6 progression migrations
for file in supabase/migrations/20261207032*.sql; do
  echo "=== $file ==="
  head -50 "$file"
done

# Step 2: Check for dependencies
grep -h "FOREIGN KEY\|CREATE TABLE\|CREATE VIEW" supabase/migrations/20261207032*.sql | sort | uniq

# Step 3: Verify RLS policies
grep -A 5 "CREATE POLICY" supabase/migrations/20261207032*.sql

# Step 4: Look for migration dependencies
grep -h "SELECT\|INSERT\|UPDATE" supabase/migrations/20261207032*.sql | head -20

# Step 5: Document findings in MIGRATION_REVIEW.md
# Create: docs/CITY_PROGRESSION_MIGRATION_REVIEW.md
# Document: Table structure, dependencies, RLS, indexes, functions
```

**Deliverable:** ✅ Detailed migration review document created

---

## 🎯 Week 2: City Progression Deployment (Days 6-10)

### Day 6-7: Staging Deployment - City Progression

**Objective:** Deploy City Progression migrations to Supabase staging

```bash
# Step 1: Create backup of staging
# (In Supabase dashboard: Project → Backups → Create backup)

# Step 2: Apply migrations sequentially
for file in \
  supabase/migrations/20261207032148_city_progression_definitions.sql \
  supabase/migrations/20261207032236_city_progression_levels.sql \
  supabase/migrations/20261207032337_city_progression_objectives.sql \
  supabase/migrations/20261207032436_city_progression_unlocks_and_xp.sql \
  supabase/migrations/20261207032459_city_progression_state.sql \
  supabase/migrations/20261207032610_city_progression_functions.sql; do
  
  echo "Deploying $file..."
  supabase db push --file "$file" --staging
  sleep 5  # Wait between migrations
done

# Step 3: Verify migrations applied
# In Supabase SQL editor:
SELECT * FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name LIKE '%progression%';

# Step 4: Test RLS policies
# Create test user, verify they only see their own progression
```

**Deliverable:** ✅ Migrations applied to staging successfully

---

### Days 7-8: Gameplay Testing - Local First

**Before cloud testing, verify locally:**

```bash
# Step 1: Merge progression branch to local main
git checkout main
git merge origin/expansion/commuter-town --no-ff -m "feat: city progression system (L1-50) with City Journey"

# Step 2: Run local test suite
npm test

# Step 3: Run game in development
npm start  # or electron

# Step 4: Gameplay testing checklist:
# □ Create new city
# □ City starts at Level 1
# □ Pigs added, XP calculated correctly
# □ Level up mechanics work
# □ Unlocked buildings available at right level
# □ Progression UI shows correctly
# □ Save/load preserves progression
# □ Reload keeps level progress

# Step 5: Test edge cases:
# □ Jump from 1 pig to 50 (level up)
# □ Lose pigs (level down? or no regression?)
# □ Already-high-level city loaded
# □ XP overflow handling
# □ Unlock edge cases (building already built then unlocked)
```

**Deliverable:** ✅ Local gameplay testing complete

---

### Days 9-10: Cloud Verification - Staging

**On Supabase staging:**

```bash
# Step 1: Create test account and city
# (Use Supabase auth or test credentials)

# Step 2: Verify progression data flow
SELECT * FROM city_progression_state 
WHERE owner_id = your_test_id;

# Step 3: Test progression RPC
SELECT rpc_name, security_definer FROM pg_proc 
WHERE proname LIKE '%progression%';

# Step 4: Monitor for errors
# (Supabase dashboard → Logs)

# Step 5: Test cross-device sync
# □ Create city on device 1
# □ Load same city on device 2
# □ Progression data matches
# □ Add pig on device 2
# □ Check level update on device 1

# Step 6: Document any issues
# Create: STAGING_TESTS.md with results
```

**Deliverable:** ✅ Staging testing complete, ready for production

---

## 🌳 Week 3: Database Schema Design for Remaining Features (Days 11-15)

### Days 11-13: Hay Mill & Pig Post Schemas

**Task:** Design database schemas for two production systems

```bash
# Step 1: Review existing code
git show origin/pig-city-ai:assets/js/hay-mill.js | head -100
git show origin/pig-city-ai:assets/js/pig-post.js | head -100

# Step 2: Identify what needs to persist
# Hay Mill:
# - Production quantity
# - Pricing history
# - Worker assignments
# - Upgrade tracking

# Pig Post:
# - Mailbox state (which pigs have mail)
# - Mail content and metadata
# - Delivery history
# - Postal worker assignments

# Step 3: Design schema tables
# Create: docs/SCHEMA_HAY_MILL_PIG_POST.md
# Tables to create:
# - hay_mill_production (production history)
# - pig_mail_mailboxes (current mailbox state)
# - pig_mail_messages (mail content)
# - pig_mail_delivery_history (delivery tracking)

# Step 4: Design migrations (2 migration files)
# 20261209000000_hay_mill_production.sql
# 20261209000100_pig_post_mail.sql

# Step 5: Create DBML documentation
# (Add to MASTER_ERD.md)
```

**Deliverable:** ✅ Schema designs documented and reviewed

---

### Days 14-15: Pig School + Hospital + Power Grid Schemas

**Task:** Most complex schema design (3 systems)

```bash
# Step 1: Review existing code
git show origin/pig-school:assets/js/pig-school.js | head -100
git show origin/pig-school:assets/js/pig-hospital.js | head -100
git show origin/pig-school:assets/js/power-grid.js | head -100

# Step 2: Design school schema
# Tables:
# - pig_school_students (enrollment, grade level, graduation)
# - pig_school_classes (class sessions, teacher assignments)
# - pig_school_attendance (attendance tracking)
# - pig_school_graduation (graduation history)

# Step 3: Design hospital schema
# Tables:
# - pig_hospital_patients (patient records, conditions)
# - pig_hospital_treatments (treatment history)
# - pig_hospital_ambulance_calls (emergency response)
# - pig_hospital_waiting_list (queue tracking)

# Step 4: Design power grid schema
# Tables:
# - pig_power_infrastructure (plant, generators, distribution)
# - pig_power_consumption (usage tracking)
# - pig_power_outages (outage history)
# - pig_power_emergency_backup (emergency power distribution)

# Step 5: Create comprehensive docs
# Create: docs/SCHEMA_SCHOOL_HOSPITAL_POWER.md
# Include: Tables, relationships, RLS, indexes

# Step 6: Design 5-6 migration files
# 20261210000000_pig_school.sql
# 20261210000100_pig_hospital.sql
# 20261210000200_pig_power_grid.sql
```

**Deliverable:** ✅ 3 major schema designs documented

---

## 🏢 Week 4: Apartments & Integration (Days 16-20)

### Days 16-18: Apartments Schema & Migration

```bash
# Step 1: Review apartments branch
git show apartments:index.html | grep -i "apartment\|aptower" | head -50

# Step 2: Design apartment schema
# Tables:
# - pig_apartments_towers (tower instances)
# - pig_apartments_units (individual units, assignments)
# - pig_apartments_customization (room furnishing)

# Step 3: Create migration
# 20261210000300_apartments.sql

# Step 4: Review housing integration
# Ensure: Capacity calculation includes apartments
#         Housing shortage detection works
#         Pigs can be assigned to apartments
```

**Deliverable:** ✅ Apartments schema designed and migrated

---

### Days 19-20: Integration Testing

```bash
# Step 1: Merge City Progression to production
git tag -a v1.1.0 -m "City Progression System"
git push origin main --tags

# Step 2: Monitor production for 48 hours
# Check: No errors in logs
#        Progression data syncs correctly
#        No game crashes

# Step 3: Plan next deployments
# Timeline for Hay Mill + Pig Post: Days 21-25
# Timeline for School + Hospital + Power: Days 26-35
# Timeline for Apartments: Days 36-40
```

**Deliverable:** ✅ Deployment plan finalized

---

## 🗂️ Deployment Checklist Template

For each feature deployment:

```markdown
# Feature: [Feature Name]
# Date: [Date]
# Branches: [Branch list]

## Pre-Deployment

- [ ] Code review complete
- [ ] All migrations tested locally on PGlite
- [ ] Database schema verified
- [ ] RLS policies reviewed
- [ ] Backward compatibility checked (old saves)
- [ ] Test suite passes (100% green)
- [ ] No conflicts with main branch
- [ ] Documentation updated

## Staging Deployment

- [ ] Backup created in Supabase
- [ ] Migrations applied to staging
- [ ] Data integrity verified
- [ ] RLS policies tested
- [ ] Cross-device sync tested
- [ ] Gameplay tested (checklist completed)
- [ ] Error logs reviewed (clean)
- [ ] Performance acceptable

## Production Deployment

- [ ] Backup created in Supabase
- [ ] Migrations applied to production
- [ ] Monitoring alerts active
- [ ] Logs monitored for 24 hours
- [ ] Player feedback collected
- [ ] No rollback needed
- [ ] Documentation published

## Post-Deployment

- [ ] Players notified of new feature
- [ ] Known issues documented
- [ ] Performance metrics recorded
- [ ] Next feature planned
```

---

## 🚨 Risk Mitigation

### Critical Success Factors

1. **Data Integrity**
   - Always test migrations on PGlite with real data first
   - Verify row counts before/after
   - Check for orphaned records
   - Test rollback procedure

2. **Cloud Safety**
   - Create Supabase backup before each deployment
   - Deploy migrations in dependency order
   - Monitor logs for errors
   - Have rollback plan ready

3. **Player Experience**
   - Don't break existing saves
   - Test save/load cycles thoroughly
   - Verify cross-device functionality
   - Alert players before major changes

4. **Code Quality**
   - Review branch conflicts carefully
   - Run full test suite before merge
   - Test gameplay thoroughly
   - Document any assumptions

### Rollback Procedures

**If migration fails on staging:**
```bash
# 1. Stop game servers
# 2. Restore backup in Supabase
# 3. Investigate failure
# 4. Create fix
# 5. Test fix locally
# 6. Re-deploy
```

**If migration fails on production:**
```bash
# 1. IMMEDIATE: Restore from backup
# 2. Alert affected players
# 3. Investigate root cause
# 4. Fix and test thoroughly
# 5. Deploy fix to staging first
# 6. Notify players of re-deployment
```

---

## 📊 Success Metrics

**After Each Deployment:**

- ✅ 0 database errors in logs
- ✅ 100% player saves still playable
- ✅ < 100ms query response time
- ✅ 0 cross-device sync failures
- ✅ All gameplay features working
- ✅ Documentation updated and accurate

---

## 🎯 Final Outcome

After completing all 4 weeks:

✅ **Merged to Main:**
- SQL Chat security fixes
- Corporate Towers
- City Progression System (L1-50)
- Hay Mill & Pig Post
- Apartments
- Pig School + Hospital + Power Grid (preliminary)

✅ **Deployed to Cloud:**
- All above features tested on staging
- Production deployment verified
- Cross-device sync working
- Save/load integrity confirmed

✅ **Player-Facing:**
- New progression system visible in game
- New buildings available based on level
- New services (mail, school, hospital, power)
- Smoother housing with apartments
- Corporate offices for employment

✅ **Documentation:**
- All features documented in ERD
- Database coverage audit updated
- Migration history complete
- Feature dependencies mapped

---

**Next Review:** After major production deployment  
**Maintained by:** Development team  
**Last Updated:** December 8, 2026
