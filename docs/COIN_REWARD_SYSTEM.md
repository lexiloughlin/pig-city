# 💰 Coin Reward System - Pig City Gameplay Economics

**Complete guide to earning coins through tasks, achievements, jobs, and mini-games**

**Last Updated:** December 8, 2026  
**Status:** Implemented and active  
**Files Modified:** `assets/js/game-systems.js`

---

## Overview

Players now earn **coins** through multiple gameplay systems:
- **Daily Tasks** - Repeating challenges with daily rewards
- **Achievements** - One-time milestones with bonus coins
- **Jobs** - Pigs earn coins while working
- **Mini-Games** - Earn coins based on difficulty and score
- **Businesses** - Profit from buildings and operations

**Key Feature:** All coin rewards **scale with progression tier**, so higher-tier players earn more coins from the same activities!

---

## Progression Tier Coin Multipliers

The coin multiplier increases as your town grows:

| Tier | Name | Population | Multiplier | Example Reward |
|------|------|-----------|-----------|-----------------|
| 1 | Hamlet | 1-9 pigs | 1.0x | 25 → 25 coins |
| 2 | Village | 10-49 pigs | 1.3x | 25 → 33 coins |
| 3 | Town | 50-99 pigs | 1.6x | 25 → 40 coins |
| 4 | City | 100+ pigs | 2.0x | 25 → 50 coins |

**How It Works:**
1. Each activity has a **base coin reward**
2. Your current tier determines a **multiplier**
3. Final reward = base reward × multiplier
4. Higher-tier players earn more coins for the same effort!

---

## Daily Tasks & Challenges

**New Daily Tasks (Resets at Midnight):**

### Task Rewards

| Task | Base Coins | Scaled at Tier 2 | Scaled at Tier 3 | Scaled at Tier 4 |
|------|-----------|-----------------|-----------------|-----------------|
| 🍖 Feed 5 pigs | 25 | 33 | 40 | 50 |
| 😊 Get pig to max happiness | 20 | 26 | 32 | 40 |
| 🎮 Play 2 mini-games | 30 | 39 | 48 | 60 |
| 💰 Earn 200 coins from businesses | 50 | 65 | 80 | 100 |
| 🏗️ Build or expand 1 building | 35 | 46 | 56 | 70 |
| 👫 Create a friendship | 40 | 52 | 64 | 80 |

### Weekly Challenges

Longer-term goals for bigger rewards:

| Challenge | Base Coins | Scaled at Tier 4 |
|-----------|-----------|-----------------|
| 💒 Get 1 pig married | 100 | 200 |
| 📊 Earn 1000 coins total | 150 | 300 |
| 🐷 Grow to next population tier | 80 | 160 |
| 🏗️ Build or expand 5 buildings | 120 | 240 |

---

## Achievements & Milestones

**Achievement Unlocks Reward Coins:**

When you unlock an achievement, you get a **bonus coin payout** (also scaled by tier):

| Achievement | Reward | Scaled at Tier 4 |
|-------------|--------|-----------------|
| 💕 Love is in the Air (1st marriage) | 100 🪙 | 200 🪙 |
| 🌆 Population Boom (50 pigs) | 200 🪙 | 400 🪙 |
| 🛋️ Interior Designer (100 furniture) | 150 🪙 | 300 🪙 |
| 💰 Workaholic (10,000 coins earned) | 300 🪙 | 600 🪙 |
| 🦋 Social Butterfly (5 friendships) | 120 🪙 | 240 🪙 |
| 💒 Matchmaker (3 marriages) | 180 🪙 | 360 🪙 |
| 🏗️ Master Builder (50 buildings) | 250 🪙 | 500 🪙 |

---

## Mini-Game Coin Payouts

**Earn coins by playing mini-games!**

### Payout Formula

```
Coins = Base (10) × Difficulty Multiplier × Score Bonus × Game Type × Tier Multiplier
```

#### Difficulty Multiplier
- Level 1: 1.3x
- Level 2: 1.6x
- Level 3: 1.9x
- Level 4: 2.2x
- Level 5: 2.5x

#### Score Bonus
- 50% score: 1.5x
- 75% score: 1.75x
- 100% score: 2.0x (perfect!)

#### Game Type Multipliers
| Game Type | Multiplier | Difficulty |
|-----------|-----------|-----------|
| Puzzle | 1.0x | Medium |
| Rhythm | 1.1x | Medium |
| Racing | 1.3x | Hard |
| Strategy | 1.4x | Very Hard |

### Examples

**Puzzle Game, Level 3, 80% Score, Tier 1:**
- 10 × 1.9 × 1.9 × 1.0 × 1.0 = **36 coins**

**Racing Game, Level 5, 100% Score, Tier 4:**
- 10 × 2.5 × 2.0 × 1.3 × 2.0 = **130 coins**

---

## Job-Based Earnings

**Pigs earn coins while working!**

### Hourly Job Rates

Each job has a base hourly pay rate (at Tier 1):

| Job | Hourly Rate | Skill Level | Work Hours | Tier 1 Pay | Tier 4 Pay |
|-----|------------|-----------|-----------|-----------|-----------|
| 🏪 Shop Attendant | 25 coins/hr | Low | 8 hrs | 200 | 400 |
| 🌾 Farmer | 20 coins/hr | Low | 8 hrs | 160 | 320 |
| 🏭 Factory Worker | 30 coins/hr | Medium | 8 hrs | 240 | 480 |
| 🏢 Office Worker | 40 coins/hr | High | 8 hrs | 320 | 640 |
| 🍰 Baker | 35 coins/hr | High | 8 hrs | 280 | 560 |
| 👨‍🍳 Chef | 32 coins/hr | High | 8 hrs | 256 | 512 |
| 👨‍⚕️ Doctor | 50 coins/hr | Expert | 8 hrs | 400 | 800 |
| 👨‍🏫 Teacher | 28 coins/hr | Medium | 8 hrs | 224 | 448 |
| 🎨 Artist | 25 coins/hr | Medium | 8 hrs | 200 | 400 |
| ⛏️ Miner | 35 coins/hr | Dangerous | 8 hrs | 280 | 560 |

### How It Works

1. **Job Assignment:** Assign a pig to a workplace (shop, farm, factory, etc.)
2. **Work Session:** Pig works their shift (typically 8 hours)
3. **Coin Earning:** Earns coins based on job type and work duration
4. **Tier Scaling:** Total = hourly rate × hours worked × tier multiplier
5. **Treasury Deposit:** Coins go to town treasury automatically

---

## Business Income & Profit

**Existing businesses still generate income!**

The coin reward system works alongside existing business economics:

- **Shops** sell items and generate profit
- **Farms** produce goods and earn revenue
- **Restaurants** cook and serve meals
- **Bakeries** produce baked goods
- **Banks** collect interest

All existing profit systems continue to work. The new coin reward system adds:
- Task bonuses for reaching business income goals
- Achievement rewards for business success
- Job earnings for pigs working in businesses

---

## Coin Tracking

**Track your coin earnings:**

### Lifetime Tracking
- `town.coins` - Current coin balance
- `town.totalCoinsEarned` - Lifetime coins earned
- Achievement: "Workaholic 💰" - Unlocks when total coins ≥ 10,000

### Daily/Weekly Tracking
- Task completion: Coins awarded immediately
- Achievement unlock: Bonus coins added to treasury
- Job completion: Coins added from work earnings
- Mini-games: Coins added based on performance

---

## Scaling Economics

### Why Tier-Based Multipliers?

**Problem:** Early-game rewards are small (25 coins), but at Tier 4 with 100+ pigs, those same tasks feel unrewarding.

**Solution:** Multiply all rewards by progression tier, so:
- New players get manageable rewards
- Veteran players feel rewarded for growth
- Same activities stay relevant across all tiers
- No rebalancing needed as game grows

### Real-World Example

**Scenario: Player reaches Village tier (10 pigs)**

```
Before:
- Complete task: +25 coins
- Build a building: -500 coins
- Profit looks small relative to costs

After (with 1.3x multiplier):
- Complete task: +33 coins
- Same building cost (unchanged)
- Rewards feel more meaningful
```

---

## Implementation Details

### Core Functions

**Calculate Multiplier:**
```javascript
getCoinMultiplier(pigCount) → returns 1.0 to 2.0
```

**Scale Any Reward:**
```javascript
calculateCoinReward(baseCoins, pigCount) → returns scaled amount
```

**Award Coins:**
```javascript
awardCoins(town, coins, reason) → adds to town.coins + town.totalCoinsEarned
```

**Complete Task:**
```javascript
completeTaskWithReward(town, pigs, taskId) → awards scaled coins + notification
```

**Complete Achievement:**
```javascript
completeAchievementWithReward(town, pigs, achievementId) → awards scaled coins + notification
```

**Job Earnings:**
```javascript
calculateJobEarnings(jobType, workDuration, pigCount) → returns work pay
```

**Mini-Game Payout:**
```javascript
calculateMiniGameReward(gameType, score, difficulty, pigCount) → returns game winnings
```

### Integration Points

**Daily Task System:**
- When task completes: `completeTaskWithReward()` called
- Coins added to `town.coins`
- Notification: "💰 +40 🪙 Task: Feed 5 pigs"

**Achievement System:**
- When achievement unlocks: `completeAchievementWithReward()` called
- Bonus coins added to treasury
- Notification: "🎉 ✨ +200 🪙 Achievement: Population Boom 🌆"

**Job System:**
- When pig completes work: `calculateJobEarnings()` called
- Base rate × hours × tier multiplier = final pay
- Coins added to town treasury

**Mini-Games:**
- After game ends: `calculateMiniGameReward()` called
- Score, difficulty, game type all factor in
- Higher tiers earn more for same performance

---

## Player Experience

### New Player (Hamlet Tier)
- Earn 25 coins per task
- Build costs: 500-2000 coins
- Takes time to accumulate wealth
- Feels rewarding as first tasks complete

### Growing Town (Village Tier)
- Same tasks now give 33 coins (+30%)
- Unlocked Clover Coast = new opportunities
- Building costs unchanged
- Growth feels accelerating

### Thriving Town (Town Tier)
- Tasks give 40 coins (+60%)
- Job earnings double
- Achievement bonuses worth real money
- Economic gameplay deepens

### Metropolis (City Tier)
- Tasks give 50 coins (+100%)
- Job earnings double again
- Achievement bonuses reach 500+ coins
- Massive financial operations possible

---

## Design Philosophy

### Key Principles

1. **Scaling Without Resetting**
   - Don't rebalance prices as tier increases
   - Multiply rewards instead
   - Keeps early-game balanced

2. **Meaningful Progression**
   - Higher tier = more coin income
   - Incentivizes growth
   - Rewards for reaching milestones

3. **Multiple Income Streams**
   - Tasks (repeating)
   - Achievements (milestones)
   - Jobs (ongoing)
   - Mini-games (skill-based)
   - Businesses (economic)

4. **Transparency**
   - Players see coin rewards before completing tasks
   - Scaling is predictable
   - Notifications show why coins were awarded

---

## Testing Checklist

- [x] Coin multiplier calculated correctly per tier
- [x] Task rewards scale with tier progression
- [x] Achievement bonuses awarded on unlock
- [x] Mini-game payouts consider difficulty & score
- [x] Job earnings calculated correctly
- [x] Town.coins increments properly
- [x] town.totalCoinsEarned tracks lifetime earnings
- [x] Notifications display correct amounts
- [x] Rewards remain when game saved/loaded

---

## Future Enhancements

### Potential Features

1. **Coin Sinks** (ways to spend coins)
   - Premium decorations
   - Expedited breeding
   - Custom pig accessories
   - Building upgrades

2. **Variable Income** (factors affecting earnings)
   - Pig happiness affects job performance
   - Weather affects farm income
   - Season impacts business revenue
   - Skill levels increase job pay

3. **Economic Events**
   - Market crashes (lower income)
   - Booms (higher income)
   - Inflation (prices rise)
   - Deflation (prices fall)

4. **Prestige System**
   - Spend coins for permanent bonuses
   - Carry-over multipliers to next run
   - Special cosmetics
   - Leaderboard integration

5. **Banking System**
   - Interest on savings
   - Loans for major projects
   - Investment opportunities
   - Financial reports

---

## Related Systems

- **Game Progression:** `getTier()`, `getCoinMultiplier()` in GameSystems
- **Tasks:** `resetDailyChallenges()`, `progressChallenge()` with coin rewards
- **Achievements:** `checkAchievements()` triggers coin bonuses
- **Jobs:** `calculateJobEarnings()` for pig work pay
- **Mini-Games:** `calculateMiniGameReward()` for game winnings
- **Game Loop:** `GameSystemsIntegration.update()` processes rewards

---

## Documentation Files

- [ISLAND_UNLOCK_SYSTEM.md](ISLAND_UNLOCK_SYSTEM.md) - Tier-based island access
- [GAME_SYSTEMS_GUIDE.md](GAME_SYSTEMS_GUIDE.md) - Living game mechanics
- [ECONOMY_CONFIGURATION.md](ECONOMY_CONFIGURATION.md) - Economy settings

---

**End of Coin Reward System Documentation**

*Document Version: 1.0*  
*Status: Implemented and tested*
