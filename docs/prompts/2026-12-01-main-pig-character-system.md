# Pig City — Personalized Main Pig Character System

I want every registered Pig City player to have their own main guinea pig character that represents them inside the game.

Implement a complete character creation, customization, progression, and gameplay system integrated with the existing authentication system and relational database.

This should feel like a combination of Animal Crossing and The Sims, but with customizable guinea pigs.

## 1. First-Time User Onboarding

Implement the following onboarding workflow:

1. User creates an account.
2. User verifies their account and signs in.
3. Application retrieves the user's profile.
4. Application checks whether the user has created a Main Pig.
5. If no Main Pig exists, automatically open the character creation experience.
6. User designs and names their guinea pig.
7. Save the character to the database.
8. Allow the user to create or select their city.
9. Place the Main Pig into the selected city.
10. Begin the introductory gameplay experience.

Returning users should automatically load their existing Main Pig.

Do not require users to recreate their guinea pig every time they log in.

Do not overwrite existing characters or city data during onboarding.

Existing users who do not yet have a Main Pig should be able to create one without losing their original city.

## 2. Character Creation Interface

Create a beautiful, interactive character customization experience that matches Pig City's existing cozy, illustrated visual style.

Include a large, live character preview that immediately updates whenever the user changes an appearance setting.

Allow users to customize the following attributes.

### Basic Information

- Pig name
- Nickname
- Birthday
- Biography
- Pronouns, if desired

The player account name and guinea pig character name must be separate fields.

### Guinea Pig Breeds

Support:

- American
- Abyssinian
- Teddy
- Peruvian
- Silkie
- Crested
- Rex
- Texel
- Coronet
- Skinny Pig

Each breed should have visually distinct fur, body, and hair characteristics.

Do not simply change the color of the same generic sprite for every breed.

### Physical Appearance

Allow customization of:

- Primary fur color
- Secondary fur color
- Third fur color
- Fur pattern
- Fur length
- Ear shape
- Ear color
- Eye color
- Nose color
- Cheek markings
- Face markings
- Body markings
- Body shape
- Hair tufts
- Fur rosettes

Support coat patterns including:

- Solid
- Two-tone
- Tricolor
- Spotted
- Face blaze
- Dalmatian-inspired
- Agouti-inspired
- Brindle-inspired
- Custom markings

Use realistic guinea pig appearances as inspiration while maintaining the existing Pig City art style.

### Accessories and Clothing

Allow users to equip:

- Bows
- Glasses
- Hats
- Crowns
- Scarves
- Flower crowns
- Necklaces
- Sweaters
- Dresses
- Jackets
- Backpacks
- Business outfits
- Pajamas
- Seasonal outfits
- Special event costumes

Support multiple accessory slots so appropriate accessories can be worn together.

### Personality

Allow users to select a primary personality and secondary traits.

Personality options should include:

- Creative
- Adventurous
- Social
- Ambitious
- Cozy
- Playful
- Curious
- Athletic
- Independent
- Friendly
- Shy
- Energetic
- Intellectual
- Entrepreneurial
- Nature-loving

Personality should influence optional activities, preferences, dialogue, and quests without preventing users from controlling their character.

### Interests

Allow users to select favorite activities:

- Painting
- Music
- Gardening
- Cooking
- Shopping
- Business
- Investing
- Exploring
- Decorating
- Sports
- Reading
- Fashion
- Mini-games
- Farming
- Socializing

Allow users to choose a favorite food, favorite color, and favorite place in the city.

## 3. Character Preview and Rendering

Implement a reusable, layered guinea pig rendering system.

Suggested rendering layers:

1. Base body
2. Breed-specific fur
3. Primary coat color
4. Secondary coat color
5. Additional markings
6. Eyes
7. Nose
8. Ears
9. Facial expression
10. Clothing
11. Accessories
12. Animation overlays

The character preview and actual gameplay sprite must use the same appearance configuration.

Do not create a character that looks customized in the editor but becomes a generic guinea pig when entering the city.

Support appropriate character views:

- Front
- Side
- Back
- Three-quarter view
- Walking
- Running
- Sitting
- Sleeping
- Eating
- Interacting

Reuse the existing rendering architecture wherever possible.

Avoid generating thousands of redundant static images for every possible customization combination.

Use composable sprite layers, color masks, and cached rendering where appropriate.

## 4. Database-First Character Architecture

Follow my mandatory database-first development rule.

Inspect the existing profiles, players, citizens, inventory, clothing, and progression tables before creating new tables.

The Main Pig must be connected to the authenticated user's profile.

Prefer integrating the Main Pig into the existing citizen architecture rather than creating a disconnected duplicate citizen system.

Evaluate the following proposed entities:

### Player Characters

Store:

- Character ID
- User ID
- Character name
- Nickname
- Biography
- Breed ID
- Birthday
- Personality
- Character status
- Creation timestamp
- Updated timestamp

Enforce one active Main Pig per user initially.

Design the architecture to support additional playable characters in the future.

### Character Appearance

Store:

- Character ID
- Primary fur color
- Secondary fur color
- Third fur color
- Coat pattern
- Eye color
- Ear configuration
- Nose color
- Body configuration
- Hair configuration
- Appearance version

### Breed Catalog

Store:

- Breed ID
- Breed name
- Description
- Base sprite references
- Available fur configurations
- Animation references
- Rendering metadata

### Character Interests

Create appropriate many-to-many relationships between characters and available interests.

### Clothing and Accessories

Support:

- Item catalog
- Item categories
- Item rarity
- Ownership
- Equipment slots
- Equipped items
- Unlock requirements
- Appearance assets
- Purchase prices

### Character Progression

Support:

- Character level
- Experience points
- Skills
- Achievements
- Quest progress
- Unlockable items
- Activity history

### Character City Membership

Connect the Main Pig to owned cities and their corresponding citizen representation.

Store city-specific information where appropriate:

- Residence
- Employment
- Location
- Relationships
- Local inventory
- City membership status

The Main Pig's identity and appearance should remain consistent across the player's cities.

Avoid duplicating the entire character profile for every city.

Clearly define how account-level progression differs from city-specific progression.

Implement appropriate primary keys, foreign keys, unique constraints, indexes, and Row Level Security policies.

Prevent users from modifying another player's character.

## 5. Make the Main Pig Playable

The Main Pig should not just be a profile picture.

It should exist as an actual interactive guinea pig inside the city.

Allow the player to:

- Select their Main Pig.
- Locate their Main Pig on the map.
- Follow their Main Pig with the camera.
- Walk around the city.
- Visit businesses.
- Enter building interiors.
- Go home.
- Attend activities.
- Work at businesses.
- Buy products.
- Eat food.
- Interact with other guinea pigs.
- Participate in mini-games.
- Attend art classes.
- Purchase artwork.
- Visit parks and amusement rides.
- Explore neighborhoods and islands.

Create two gameplay modes.

### City Builder Mode

The player manages the city from a bird's-eye perspective using existing city-building functionality.

### Main Pig Mode

The player controls or directs their personalized guinea pig within the living city.

Support switching between the two modes without losing gameplay state.

When the player returns to City Builder Mode, the Main Pig can resume appropriate autonomous activities.

## 6. Main Pig Home

Every Main Pig should be able to have a personal residence.

Allow users to:

- Choose an available home.
- Purchase or rent housing using simulated game currency.
- Decorate their home.
- Place furniture.
- Customize rooms.
- Store personal belongings.
- Display achievements.
- Display purchased artwork.
- Invite other guinea pigs.
- Upgrade their residence.

Persist all meaningful home customization in the database.

Do not assign homes that violate occupancy or ownership constraints.

## 7. Main Pig Needs and Daily Life

Implement an extensible character needs system.

Possible needs:

- Hunger
- Energy
- Happiness
- Social satisfaction
- Comfort
- Fun

Allow the Main Pig to perform activities that satisfy these needs.

The system should remain cozy and enjoyable rather than excessively demanding.

Do not punish players for being offline for extended periods.

Support personal routines, favorite activities, and meaningful character interactions.

## 8. Character Skills

Implement a skill progression system.

Possible skills:

- Art
- Cooking
- Gardening
- Farming
- Business
- Finance
- Music
- Athletics
- Social skills
- Crafting

Skills should improve through actual gameplay activities.

For example:

- Attending Emma's art studio improves art skills.
- Harvesting crops improves farming skills.
- Preparing meals improves cooking skills.
- Managing businesses improves business skills.

Skill progression should unlock appropriate activities, rewards, recipes, decorations, and customization options.

Store skill progression and related events in the database.

## 9. Personal Wardrobe

Create a fully interactive wardrobe accessible through the player's profile and home.

Allow users to:

- View owned clothing.
- Try on accessories.
- Preview outfits.
- Save favorite outfits.
- Equip outfits.
- Purchase new clothing.
- Unlock clothing through achievements.
- Collect seasonal items.
- Create named outfit presets.

Changing an outfit must immediately update the Main Pig's appearance inside the city.

Do not allow users to equip items they do not own unless explicitly previewing them.

## 10. Profile and Navigation Integration

After login, replace the Sign In button with:

Hi, [User's First Name]!

Use the player's customized Main Pig as their profile avatar.

Clicking the greeting should open a dropdown containing:

- My Profile
- My Main Pig
- My Wardrobe
- My Home
- My Cities
- My Statistics
- Achievements
- Account Settings
- Sign Out

The profile page should prominently display the customized guinea pig.

Include:

- Player name
- Main Pig name
- Breed
- Personality
- Character level
- Experience
- Favorite activities
- Current occupation
- Current residence
- Equipped outfit
- Achievements
- Skill progression

Allow users to reopen the character editor to modify eligible appearance settings.

Keep character IDs stable when editing appearance.

## 11. Main Pig Social Relationships

Integrate the player's Main Pig with the existing citizen relationship system.

Allow the Main Pig to develop:

- Friends
- Best friends
- Coworkers
- Neighbors
- Mentors
- Business connections

Relationships should develop through meaningful interactions.

Allow the Main Pig to meet other existing guinea pigs, attend activities together, visit businesses, and participate in city events.

Do not duplicate existing citizens when creating relationships.

## 12. Pig City AI Integration

Integrate the Main Pig system with SQL Chat and RAG.

SQL Chat should support questions such as:

- What skills has my Main Pig developed?
- Which businesses does my pig visit most frequently?
- Who are my pig's closest friends?
- How much money has my pig earned?
- Which outfits have I unlocked?
- What activities does my pig enjoy most?
- How has my pig progressed over time?

RAG should answer questions such as:

- How do I customize my pig?
- How do I unlock clothing?
- How do I improve art skills?
- How do personalities work?
- How do I purchase a house?
- How do I control my Main Pig?

Update the RAG knowledge base whenever verified character features are added or changed.

Enforce user-level authorization for all personal character data.

## 13. Persistence and Recovery

All character creation and customization data must remain saved across:

- Page refreshes
- Browser restarts
- Signing out
- Signing back in
- Switching devices
- Switching owned cities

Use the database as the authoritative source of truth.

Implement appropriate save versions and recovery checkpoints.

Ensure that character creation cannot accidentally replace an existing city.

Prevent duplicate Main Pigs caused by repeated onboarding requests, interrupted registration, or multiple browser tabs.

Allow users to resume unfinished character creation safely.

## 14. Visual Design

Maintain Pig City's original detailed, illustrated, cozy aesthetic.

The character editor should include:

- Large character preview
- Soft cream background
- Pastel pink and sage accents
- Breed selection cards
- Fur color swatches
- Pattern thumbnails
- Clothing thumbnails
- Accessory previews
- Character animations
- Randomize button
- Reset customization button
- Back and next navigation
- Final character confirmation screen

Make the character creation experience feel polished, playful, and personal.

Do not replace existing detailed guinea pig artwork with generic circles or geometric shapes.

## 15. Testing

Test:

- First-time user onboarding.
- Character creation.
- Breed selection.
- Fur customization.
- Accessory customization.
- Personality selection.
- Character preview updates.
- Saving appearance.
- Reloading appearance after login.
- Editing an existing character.
- Switching between accounts.
- Switching between cities.
- Preventing duplicate Main Pigs.
- Preventing unauthorized character modification.
- Wardrobe persistence.
- Character placement in the city.
- Character movement.
- Building interactions.
- Profile avatar updates.
- SQL Chat authorization.
- Recovery following interrupted saves.

Test using separate demonstration accounts.

Do not risk my original Pig City save.

## 16. Implementation Order

Begin immediately:

1. Inspect existing authentication and citizen architecture.
2. Preserve existing game data.
3. Design the database relationships.
4. Create necessary SQL migrations.
5. Implement Main Pig ownership and persistence.
6. Implement first-time onboarding.
7. Build the interactive character editor.
8. Implement reusable character rendering.
9. Connect the customized character to the user profile.
10. Implement in-game Main Pig selection and control.
11. Implement wardrobe functionality.
12. Expand personal progression, homes, and relationships.
13. Integrate SQL Chat and RAG.
14. Test all features.
15. Update the ERD, data dictionary, documentation, and LLM prompt history.

Prioritize a fully functioning character creation system, persistent customization, profile integration, and actual gameplay representation before adding advanced character progression.

Implement directly in the existing project. Do not stop after producing a design document.

Preserve every existing working Pig City feature and continue following my database-first architecture.