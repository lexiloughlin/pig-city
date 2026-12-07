# Pig City — City Development Pathway, Leveling and Unlock System

## Primary objective

I want Pig City to have a clear, structured progression pathway similar to established city-building and simulation games.

The current game has many features, buildings and activities, but there is not enough direction or motivation to continue playing.

Implement an interconnected City Development Pathway that gives players meaningful short-term objectives, long-term goals, increasingly complex challenges and exciting unlockable content.

This should become a central component of gameplay, not an optional decorative interface.

## 1. Create 50 city development levels

Organize the city progression system into 10 major development stages:

- Levels 1–5: Tiny Settlement
- Levels 6–10: Growing Village
- Levels 11–15: Small Town
- Levels 16–20: Thriving Town
- Levels 21–25: Established City
- Levels 26–30: Metropolitan City
- Levels 31–35: Regional Capital
- Levels 36–40: Economic Powerhouse
- Levels 41–45: World-Class City
- Levels 46–50: Pig City Empire

Every individual level must have:

- A unique name.
- A development XP requirement.
- One or more meaningful gameplay objectives.
- Prerequisites.
- Unlockable content.
- Completion rewards.
- A description.
- A visual milestone icon.
- A progress indicator.
- A subsequent level.

Major milestones should unlock entirely new gameplay mechanics rather than only additional decorative items.

## 2. Create an interactive visual pathway

Add a dedicated City Journey or Development Pathway screen accessible from the main game interface.

Design it as an illustrated winding road connecting development milestones.

Match Pig City's established hand-drawn storybook, cozy cottagecore, pastel illustrated aesthetic.

Use individual illustrated milestone icons representing cottages, farms, shops, factories, banks, city halls, transportation networks, islands and metropolitan buildings.

Do not use generic emoji icons as the primary artwork.

The interface must support:

- Scrolling through all 50 levels.
- Selecting individual milestones.
- Viewing completed levels.
- Viewing locked levels.
- Viewing the current level.
- Previewing future buildings.
- Viewing unlockable furniture.
- Viewing level requirements.
- Viewing progress toward every requirement.
- Viewing available rewards.
- Claiming eligible rewards.
- Pinning an active objective.

Completed milestones should have visible checkmarks. Current milestones should have distinctive highlighting. Future milestones should appear locked while remaining inspectable.

## 3. Meaningful level requirements

City progression should not depend exclusively on accumulated XP.

Depending on the level, require combinations of:

- Population thresholds.
- Available housing.
- Occupied homes.
- Citizen happiness.
- Employment.
- Business profitability.
- Production output.
- Agricultural self-sufficiency.
- Completed supply chains.
- Completed citizen quests.
- Completed construction contracts.
- Financial sustainability.
- Public services.
- Transportation coverage.
- Regional development.

All requirements must be evaluated using real game state.

Do not create artificial progress values or award advancement for functionality that is not actually implemented.

## 4. Unlockable content

Connect the progression pathway to the existing building catalog, furniture catalog, gameplay systems and city expansion capabilities.

Potential unlocks include:

- Additional residential buildings.
- Building upgrades.
- New businesses.
- Specialized production equipment.
- New furniture collections.
- Personal guinea pig accessories.
- Banking and investment features.
- Agricultural systems.
- Transportation infrastructure.
- Government management.
- Public services.
- New districts.
- Additional islands.
- Regional trade.
- Premium architecture.
- Legendary buildings.

Locked content should remain visible in relevant catalogs with a clear explanation of its unlock requirements.

Selecting a locked building should provide a link to its required milestone.

Do not remove or disable buildings that existing players already own.

## 5. Separate progression systems

Maintain distinct systems for:

- City development level: 1–50.
- Personal player level: 1–100.
- Individual building level: 1–3.
- Guinea pig skills and career progression.
- Business reputation and development where appropriate.

Do not combine these into one confusing XP system.

City level represents development of the city as a whole.

Player level represents personal participation, achievements and experience.

Building level represents physical and functional building upgrades.

## 6. Development branches

Introduce specialized progression branches that complement the primary city pathway:

### Agriculture and industry

Farming, Hay Mill production, manufacturing, distribution and regional trade.

### Commerce and finance

Retail, entrepreneurship, banking, corporations, stock exchange and property investment.

### Infrastructure and government

Housing, roads, public services, transportation, utilities and regional administration.

### Culture and quality of life

Art, education, entertainment, tourism, parks, festivals and prestigious architecture.

Allow players to specialize without forcing every city to have identical development priorities.

## 7. XP system

Award development XP for meaningful completed activities.

Examples include construction, welcoming residents, successful production, business openings, quests, contracts, resolving shortages and improving infrastructure.

Create configurable XP values rather than hardcoding rewards throughout unrelated game functions.

Prevent exploitative XP farming through repeated placement, deletion and repurchase of the same objects.

Use appropriate diminishing returns and event validation.

## 8. Level-up experience

When a player completes a development milestone, display an illustrated celebration screen.

Include:

- Previous city level.
- New city level.
- New city rank where applicable.
- Completed objectives.
- Coins or XP earned.
- Newly unlocked buildings.
- Newly unlocked furniture.
- Newly unlocked gameplay mechanics.
- Preview of the next milestone.

Use tasteful animation, confetti and sound effects consistent with Pig City's existing visual identity.

Major milestones should feel substantially more exciting than ordinary progression.

## 9. Progression-aware challenges

Connect the existing or planned quest engine with the City Development Pathway.

Generate relevant quests based on:

- Current city level.
- Available buildings.
- Unlocked mechanics.
- Existing inventory.
- Current city conditions.
- Citizen needs.
- Business performance.

Players should never receive mandatory objectives requiring unavailable buildings or locked gameplay mechanics.

Create alternative objectives where necessary to avoid progression deadlocks.

## 10. Database-first implementation

Inspect the existing Supabase/PostgreSQL schema before implementing persistent functionality.

Potential entities or schema extensions include:

- City development stages.
- City level definitions.
- Level requirements.
- Level prerequisites.
- City progression state.
- Development XP history.
- Level completion history.
- Unlockable content.
- City unlock records.
- Development branches.
- Branch progression.
- Milestone rewards.
- Reward claims.
- Player progression.
- Gameplay event definitions.

Reuse existing database tables wherever possible.

All persistent progression must be recorded in the database.

Use server-validated gameplay events and actual game state to determine progress.

Reward claims must be atomic and idempotent.

Prevent duplicate rewards, invalid advancement and manipulated XP balances.

## 11. Protect existing players and cities

This is extremely important.

Do not reset existing cities or force established players to begin again at Level 1.

Implement a migration that evaluates existing cities based on their current buildings, population, economic activity, achievements and other available historical records.

Assign an appropriate initial development level based on verified progress.

Preserve all previously owned buildings, furniture, land, businesses and guinea pigs, even when those objects would normally unlock at a higher level.

Offer optional new Campaign cities for players who want to experience the full progression pathway from Level 1.

Keep existing Sandbox functionality available.

## 12. Difficulty balancing

Early levels should be achievable relatively quickly.

Intermediate levels should require deliberate planning and economic management.

Advanced levels should require interconnected systems, long-term projects and sustainable city development.

Avoid excessive grinding, repetitive objectives and punitive daily login mechanics.

Difficulty should come from interesting decisions, trade-offs and increasingly sophisticated city management.

## 13. Implementation sequence

1. Audit existing progression, quest, achievement, building and database systems.
2. Create the necessary database migrations.
3. Define all 50 development levels.
4. Implement objective evaluation using existing game state.
5. Implement XP and milestone progression.
6. Build the visual City Development Pathway.
7. Integrate unlocks with existing catalogs.
8. Implement level-up celebrations.
9. Integrate quests and dynamic challenges.
10. Implement existing-city progression migration.
11. Balance objectives and rewards.
12. Test progression, persistence, save compatibility and reward validation.

Begin with a complete, playable Levels 1–10 experience. Define the remaining pathway, but only activate objectives and unlocks once their required gameplay systems are functional.

Do not stop after creating a mockup or a database schema.

Preserve existing functionality, respect repository ownership boundaries, protect all saved cities and update the development documentation.

The final objective is for every Pig City player to know what they are working toward, what they need to accomplish next and what exciting content they will unlock as their city grows.