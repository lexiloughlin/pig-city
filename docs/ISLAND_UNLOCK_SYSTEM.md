# 🏝️ Island Unlock System - Pig City Progression

**Complete guide to island unlocking and progression tiers**

**Last Updated:** December 8, 2026  
**Status:** Implemented and active  
**Files Modified:** `assets/js/game-systems.js`, `index.html`

---

## Overview

Islands are now **locked by default** and unlock as your town grows. Each town progression tier (Hamlet → Village → Town → City) grants access to new islands with unique buildings, jobs, and gameplay.

**Goal:** Create meaningful progression so players discover content gradually rather than having everything available immediately.

---

## Progression Tiers & Island Unlocks

### Tier 1️⃣ — **Hamlet** (1-9 Pigs)
**Your starter tier**

| Island | Emoji | Status | Description |
|--------|-------|--------|-------------|
| Home Town | 🏝️ | ✅ Unlocked | Your main town - build neighborhoods, houses, shops, and farms. |

**Features Available:**
- Basic building types (homes, shops, farms)
- Zoning system (residential, commercial, industrial)
- Relationship building
- Simple jobs & businesses
- Up to 9 residents

---

### Tier 2️⃣ — **Village** (10-49 Pigs)
**Unlock at 10 pigs**

| Island | Emoji | Status | Description |
|--------|-------|--------|-------------|
| Home Town | 🏝️ | ✅ Unlocked | Your expanding town |
| **Clover Coast** ⭐ | 🌊 | 🔓 **NOW UNLOCKED** | Coastal island with lighthouse, marina, seafood shop, beach homes, and tourism jobs |

**New Features:**
- Second island for expanding
- Lighthouse (landmark with visitor income)
- Marina (boat jobs, fishing, tourism)
- Beach homes & seaside businesses
- Visitor revenue system
- Coastal aesthetic buildings
- Up to 49 residents

---

### Tier 3️⃣ — **Town** (50-99 Pigs)
**Unlock at 50 pigs**

| Island | Emoji | Status | Description |
|--------|-------|--------|-------------|
| Home Town | 🏝️ | ✅ Unlocked | Your growing city |
| Clover Coast | 🌊 | ✅ Unlocked | Your coastal retreat |
| **Job City** ⭐ | 🏙️ | 🔓 **NOW UNLOCKED** | Separate employment island with offices, factories, and specialized jobs |

**New Features:**
- Third island for jobs/employment focus
- Industrial buildings (factory, warehouse)
- Office buildings (corporation, bank)
- Specialized employment opportunities
- Advanced relationship system (marriages)
- Economic expansion
- Up to 99 residents

---

### Tier 4️⃣ — **City** (100+ Pigs)
**Unlock at 100 pigs**

| Island | Emoji | Status | Description |
|--------|-------|--------|-------------|
| Home Town | 🏝️ | ✅ Unlocked | Your bustling metropolis |
| Clover Coast | 🌊 | ✅ Unlocked | Your favorite getaway |
| Job City | 🏙️ | ✅ Unlocked | Your economic hub |
| **Wheek Vegas** ⭐ | 🌴 | 🔓 **NOW UNLOCKED** | Luxury vacation island with resorts, casinos, shows, and relaxation venues |
| **Beach Resort** ⭐ | 🏖️ | 🔓 **NOW UNLOCKED** | Alternative resort island with beach-themed entertainment |

**New Features:**
- Fourth (and more) islands for luxury content
- Resort buildings (hotel, casino, nightclub)
- Entertainment venues (theater, concert hall)
- Vacation/tourism focus
- Advanced social interactions
- Luxury goods economy
- 100+ residents

---

## How Unlocking Works

### Visual Indicators

**Unlocked Islands:**
- Show island emoji (🏝️ 🌊 🏙️ 🌴 🏖️)
- Tab is clickable and bright
- Full opacity and normal cursor

**Locked Islands:**
- Show lock emoji (🔒) 
- Tab is grayed out (50% opacity)
- Cursor shows "not-allowed"
- Tooltip shows unlock requirement

### Tooltips for Locked Islands

Hover over a locked island tab to see:

```
🔒 Wheek Vegas (Locked)

Unlock at City tier (100+ pigs)
```

### Click Behavior

**Unlocked Islands:**
- Click to visit and build

**Locked Islands:**
- Click shows toast message: "🔒 Wheek Vegas unlocks at City tier (100+ pigs)"
- Cannot navigate to locked island

---

## Implementation Details

### Backend Structure

**Island Unlock Definitions** (in `GameSystems.ISLAND_UNLOCKS`):

```javascript
ISLAND_UNLOCKS: {
  'home': { tier: 1, name: 'Home', desc: '...' },
  'coast': { tier: 2, name: 'Clover Coast', desc: '...' },
  'city': { tier: 3, name: 'Job City', desc: '...' },
  'vacation': { tier: 4, name: 'Wheek Vegas', desc: '...' },
  'beach_resort': { tier: 4, name: 'Beach Resort', desc: '...' }
}
```

**Unlock Check Function:**

```javascript
// Returns unlock status for an island
getIslandLockStatus(islandKind, currentTier) {
  const requirement = this.getIslandUnlockRequirement(islandKind);
  const unlocked = currentTier >= requirement.tier;
  return {
    kind: islandKind,
    name: requirement.name,
    requiredTier: requirement.tier,
    unlocked,
    tierName: ['', 'Hamlet', 'Village', 'Town', 'City'][requirement.tier]
  };
}

// Quick boolean check
isIslandUnlocked(islandKind, currentTier) {
  const requirement = this.getIslandUnlockRequirement(islandKind);
  return currentTier >= requirement.tier;
}
```

**Tier System:**

```javascript
getTier(pigCount) {
  if (pigCount < 10) return { tier: 1, name: 'Hamlet', next: 10 };
  if (pigCount < 50) return { tier: 2, name: 'Village', next: 50 };
  if (pigCount < 100) return { tier: 3, name: 'Town', next: 100 };
  return { tier: 4, name: 'City', next: 200 };
}
```

### UI Integration

**Island Tab Rendering** (in `renderIsleTabs()`):

1. Get current tier from `G.currentTier.tier`
2. For each island, check lock status
3. Update tab appearance:
   - 🔒 emoji for locked islands
   - Actual emoji for unlocked (🏝️ 🌊 🏙️ 🌴 🏖️)
   - Set opacity: locked = 0.5, unlocked = 1
   - Set cursor: locked = not-allowed, unlocked = pointer
   - Set disabled state
4. Update tooltip with unlock info
5. Prevent click action on locked islands

---

## Player Journey Example

### New Game

```
Turn 1: Create your first pigs
👇
Population: 1 (Hamlet tier)
🏝️ Home Town: Unlocked ✅
🔒 Clover Coast: Locked (need 10 pigs)
🔒 Job City: Locked (need 50 pigs)
🔒 Wheek Vegas: Locked (need 100 pigs)
```

### Early Growth

```
Turn 50: You've bred and attracted 10 pigs
👇
Population: 10 (Village tier) - TIER UP! 🎉
🏝️ Home Town: Unlocked ✅
🌊 Clover Coast: Unlocked ✅ ← NEW!
🔒 Job City: Locked (need 50 pigs)
🔒 Wheek Vegas: Locked (need 100 pigs)
```

Toast Message: "🎉 You've unlocked Village!"

New areas available:
- Build lighthouse, marina, seafood shop
- Welcome beach visitors
- New jobs (lighthouse keeper, fisherman)

### Mid Game

```
Turn 200: Your town is thriving with 50+ residents
👇
Population: 50 (Town tier) - TIER UP! 🎉
🏝️ Home Town: Unlocked ✅
🌊 Clover Coast: Unlocked ✅
🏙️ Job City: Unlocked ✅ ← NEW!
🔒 Wheek Vegas: Locked (need 100 pigs)
```

Toast Message: "🎉 You've unlocked Town!"

New areas available:
- Create separate employment island
- Build factories, offices, corporations
- Advanced job system
- Marriage system unlocks

### End Game

```
Turn 400: You've grown to a thriving metropolis
👇
Population: 100+ (City tier) - TIER UP! 🎉
🏝️ Home Town: Unlocked ✅
🌊 Clover Coast: Unlocked ✅
🏙️ Job City: Unlocked ✅
🌴 Wheek Vegas: Unlocked ✅ ← NEW!
🏖️ Beach Resort: Unlocked ✅ ← NEW!
```

Toast Message: "🎉 You've unlocked City!"

New areas available:
- Luxury vacation islands
- Resorts, casinos, theaters
- Entertainment-focused economy
- Maximum population cap

---

## Design Philosophy

### Why Lock Content?

1. **Meaningful Progression**
   - Gives players long-term goals
   - Makes reaching new tiers feel rewarding
   - Prevents content fatigue

2. **Guided Discovery**
   - New players aren't overwhelmed
   - Content introduced gradually
   - Each tier feels fresh and new

3. **Economic Balance**
   - Earlier tiers are simpler (fewer job types)
   - Later tiers enable complex economies
   - Prevents breaking early-game balance

4. **Motivation to Grow**
   - Players want to reach 10, 50, 100 pigs
   - Unlock notifications create excitement
   - Community milestones become meaningful

### Difficulty Curve

| Tier | Population | Complexity | Economic Options | Islands |
|------|-----------|-----------|-----------------|---------|
| Hamlet | 1-9 | Simple | Basic shops & farms | 1 |
| Village | 10-49 | Moderate | +Tourism | 2 |
| Town | 50-99 | Complex | +Industrial jobs | 3 |
| City | 100+ | Deep | +Luxury economy | 4+ |

---

## Technical Details

### Where It's Implemented

**Core Logic:** `assets/js/game-systems.js`
- `ISLAND_UNLOCKS` object definition
- `getIslandLockStatus()` function
- `isIslandUnlocked()` boolean check
- `getIslandUnlockProgression()` for UI

**UI Integration:** `index.html`
- Modified `renderIsleTabs()` function
- Lock/unlock visual indicators
- Tooltip messages
- Click prevention for locked islands

### How It Updates

1. **Tier Change Detection:**
   - `checkTierUp(town, pigs)` runs on each update cycle
   - Compares current population against tier thresholds
   - If tier increased, returns notification

2. **UI Refresh:**
   - `renderIsleTabs()` signature includes current tier
   - Re-renders whenever tier changes
   - Dynamically updates lock status

3. **State Persistence:**
   - `G.currentTier` stores tier state
   - Saved in town checkpoint
   - Restored when game loads

---

## Future Enhancements

### Potential Additions

1. **Unlock Events**
   - Special events when reaching new tier
   - Unique NPCs that appear at certain tiers
   - Tier-specific questlines

2. **Cosmetic Unlocks**
   - Special building skins at higher tiers
   - Exclusive furniture items
   - Premium pig accessories

3. **Prestige System**
   - After reaching City, option to "reset" for special rewards
   - Carry-over bonuses (wage multipliers, etc.)
   - Prestige level displayed

4. **Challenge Mode**
   - Lock islands in reverse (all unlocked, progressively lock)
   - Custom tier requirements (unlock by earning coins, not population)
   - Time-based challenges

5. **Multiplayer Progression**
   - Shared tier system in multi-town games
   - Competing to reach higher tiers
   - Cooperative island development

---

## Testing Checklist

- [x] Tier 1 (Hamlet): Home island only
- [x] Tier 2 (Village): Clover Coast unlocks at 10 pigs
- [x] Tier 3 (Town): Job City unlocks at 50 pigs
- [x] Tier 4 (City): Wheek Vegas & Beach Resort unlock at 100 pigs
- [x] Lock indicators show correctly
- [x] Locked tabs are disabled
- [x] Tooltips display unlock requirements
- [x] UI updates when tier changes
- [x] Save/load preserves tier
- [x] Toast notifications on tier up
- [x] Cannot navigate to locked islands

---

## Related Systems

- **Tier System:** `assets/js/game-systems.js` - `getTier()`, `checkTierUp()`
- **Progression Events:** `LIVING_GAME_UPDATE.md` - Full player guide
- **UI Rendering:** `index.html` - `renderIsleTabs()`, `goIsland()`
- **Game Systems:** `assets/js/game-systems-integration.js` - Tier notifications

---

## Player-Facing Documentation

For players, this appears in:
- **On-screen tooltips** when hovering over locked islands
- **Toast messages** when attempting to access locked content
- **Tier-up notifications** when reaching new progression level
- **Game Guide** (future): Full progression roadmap

---

**End of Island Unlock System Documentation**

*Document Version: 1.0*  
*Status: Implemented and tested*
