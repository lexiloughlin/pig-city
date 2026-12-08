-- Pig City Sample Data (DML)
-- Comprehensive INSERT statements demonstrating all major features
-- Run this after the schema migrations to populate sample data

-- ========================================
-- PLAYERS (10 records)
-- ========================================

INSERT INTO public.players (id, display_name, created_at, deleted_at)
VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'Mayor Alice', NOW() - INTERVAL '90 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440002', 'City Builder Bob', NOW() - INTERVAL '75 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440003', 'Pig Lover Carol', NOW() - INTERVAL '60 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440004', 'Developer Dave', NOW() - INTERVAL '45 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440005', 'Economist Emma', NOW() - INTERVAL '30 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440006', 'Designer Felix', NOW() - INTERVAL '20 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440007', 'Explorer Grace', NOW() - INTERVAL '15 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440008', 'Strategist Henry', NOW() - INTERVAL '10 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440009', 'Creative Iris', NOW() - INTERVAL '7 days', NULL),
  ('550e8400-e29b-41d4-a716-446655440010', 'Casual Jack', NOW() - INTERVAL '3 days', NULL)
ON CONFLICT DO NOTHING;

-- ========================================
-- PLAYER GAMES / TOWNS (15 records)
-- ========================================

INSERT INTO public.player_games (id, player_id, name, description, state, platform, app_version, pig_count, building_count, coin_total, play_time_minutes, game_progress_percent, achievements_unlocked, last_played, created_at, updated_at)
VALUES
  -- Player 1 (Alice) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Meadowbrook Valley', 'A flourishing agricultural community',
    '{"day":87,"coins":4250,"pigs":16,"buildings":28,"resources":{"hay":45,"water":38,"vegetables":22}}', 'web', '1.0.1', 16, 28, 4250, 450, 85, 12, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '90 days', NOW() - INTERVAL '2 hours'),
  
  ('650e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', 'Sandbox Town', 'Practice and experimentation',
    '{"day":5,"coins":200,"pigs":2,"buildings":5,"resources":{"hay":10,"water":8,"vegetables":4}}', 'web', '1.0.1', 2, 5, 200, 15, 15, 1, NOW() - INTERVAL '25 days', NOW() - INTERVAL '75 days', NOW() - INTERVAL '25 days'),
  
  -- Player 2 (Bob) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Downtown Metro', 'A bustling city center',
    '{"day":62,"coins":5890,"pigs":22,"buildings":35,"resources":{"hay":60,"water":50,"vegetables":35}}', 'mac', '1.0.1', 22, 35, 5890, 380, 75, 15, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '75 days', NOW() - INTERVAL '1 hour'),
  
  ('650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 'Island Paradise', 'Tropical island resort',
    '{"day":40,"coins":3100,"pigs":12,"buildings":18,"resources":{"hay":35,"water":28,"vegetables":20}}', 'web', '1.0.1', 12, 18, 3100, 220, 55, 8, NOW() - INTERVAL '3 days', NOW() - INTERVAL '45 days', NOW() - INTERVAL '3 days'),
  
  -- Player 3 (Carol) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Pig Haven', 'Sanctuary for happy pigs',
    '{"day":95,"coins":6450,"pigs":28,"buildings":42,"resources":{"hay":80,"water":70,"vegetables":50}}', 'web', '1.0.1', 28, 42, 6450, 520, 95, 18, NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '60 days', NOW() - INTERVAL '30 minutes'),
  
  ('650e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440003', 'Mini Test', 'Quick test town',
    '{"day":12,"coins":850,"pigs":5,"buildings":10,"resources":{"hay":15,"water":12,"vegetables":8}}', 'web', '1.0.1', 5, 10, 850, 45, 30, 3, NOW() - INTERVAL '20 days', NOW() - INTERVAL '50 days', NOW() - INTERVAL '20 days'),
  
  -- Player 4 (Dave) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440004', 'Developer City', 'Built for tech pigs',
    '{"day":78,"coins":4100,"pigs":18,"buildings":31,"resources":{"hay":50,"water":42,"vegetables":28}}', 'web', '1.0.1', 18, 31, 4100, 350, 70, 10, NOW() - INTERVAL '5 hours', NOW() - INTERVAL '45 days', NOW() - INTERVAL '5 hours'),
  
  ('650e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440004', 'Experiment Lab', 'Testing new features',
    '{"day":22,"coins":1200,"pigs":8,"buildings":14,"resources":{"hay":25,"water":20,"vegetables":15}}', 'mac', '1.0.1', 8, 14, 1200, 95, 40, 4, NOW() - INTERVAL '8 days', NOW() - INTERVAL '30 days', NOW() - INTERVAL '8 days'),
  
  -- Player 5 (Emma) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 'Economy Prime', 'Maximum profit focus',
    '{"day":58,"coins":7200,"pigs":25,"buildings":38,"resources":{"hay":70,"water":60,"vegetables":40}}', 'web', '1.0.1', 25, 38, 7200, 420, 80, 14, NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '30 days', NOW() - INTERVAL '45 minutes'),
  
  ('650e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440005', 'Commerce Hub', 'Trading post town',
    '{"day":35,"coins":2950,"pigs":14,"buildings":22,"resources":{"hay":40,"water":35,"vegetables":25}}', 'web', '1.0.1', 14, 22, 2950, 180, 50, 7, NOW() - INTERVAL '12 days', NOW() - INTERVAL '20 days', NOW() - INTERVAL '12 days'),
  
  -- Player 6 (Felix) - 2 towns
  ('650e8400-e29b-41d4-a716-446655440011', '550e8400-e29b-41d4-a716-446655440006', 'Aesthetic Haven', 'Beautifully designed',
    '{"day":48,"coins":3450,"pigs":16,"buildings":25,"resources":{"hay":45,"water":38,"vegetables":28}}', 'web', '1.0.1', 16, 25, 3450, 280, 65, 11, NOW() - INTERVAL '18 hours', NOW() - INTERVAL '20 days', NOW() - INTERVAL '18 hours'),
  
  ('650e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440006', 'Art District', 'Creative community',
    '{"day":28,"coins":1850,"pigs":10,"buildings":16,"resources":{"hay":28,"water":24,"vegetables":18}}', 'web', '1.0.1', 10, 16, 1850, 125, 45, 6, NOW() - INTERVAL '4 days', NOW() - INTERVAL '15 days', NOW() - INTERVAL '4 days'),
  
  -- Player 7 (Grace) - 1 town
  ('650e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440007', 'Explorer's Map', 'Discovering new areas',
    '{"day":31,"coins":2100,"pigs":11,"buildings":19,"resources":{"hay":32,"water":28,"vegetables":20}}', 'web', '1.0.1', 11, 19, 2100, 160, 52, 8, NOW() - INTERVAL '36 hours', NOW() - INTERVAL '15 days', NOW() - INTERVAL '36 hours'),
  
  -- Player 8 (Henry) - 1 town
  ('650e8400-e29b-41d4-a716-446655440014', '550e8400-e29b-41d4-a716-446655440008', 'Strategy Nexus', 'Optimized management',
    '{"day":19,"coins":1550,"pigs":8,"buildings":14,"resources":{"hay":22,"water":18,"vegetables":13}}', 'web', '1.0.1', 8, 14, 1550, 110, 42, 5, NOW() - INTERVAL '72 hours', NOW() - INTERVAL '10 days', NOW() - INTERVAL '72 hours'),
  
  -- Player 9 (Iris) - 1 town
  ('650e8400-e29b-41d4-a716-446655440015', '550e8400-e29b-41d4-a716-446655440009', 'Creative Sandbox', 'Learning the ropes',
    '{"day":8,"coins":450,"pigs":3,"buildings":7,"resources":{"hay":12,"water":10,"vegetables":6}}', 'web', '1.0.1', 3, 7, 450, 35, 20, 2, NOW() - INTERVAL '14 hours', NOW() - INTERVAL '7 days', NOW() - INTERVAL '14 hours')
ON CONFLICT DO NOTHING;

-- ========================================
-- PLAYER STATS (10 records - one per player)
-- ========================================

INSERT INTO public.player_stats (id, player_id, total_games_created, total_games_deleted, total_pigs_raised, total_buildings_built, total_coins_earned, total_minutes_played, games_exported, games_imported, achievements, challenges_completed, marriages_arranged, islands_created, highest_population, favorite_building, favorite_pig, preferred_platform, play_sessions, created_at, updated_at)
VALUES
  ('750e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 2, 0, 44, 70, 10700, 465, 1, 0, '["first_pig", "ten_residents", "shopkeeper", "mayor_tax", "housing_approved"]', 3, 2, 0, 28, 'bank', 'Toki', 'web', 25, NOW() - INTERVAL '90 days', NOW() - INTERVAL '2 hours'),
  ('750e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', 2, 0, 50, 85, 9000, 400, 2, 1, '["first_pig", "ten_residents", "trader", "population_20"]', 2, 3, 1, 35, 'pcse', 'Mochi', 'mac', 22, NOW() - INTERVAL '75 days', NOW() - INTERVAL '1 hour'),
  ('750e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440003', 2, 1, 65, 95, 12800, 585, 3, 0, '["first_pig", "ten_residents", "mayor_housing", "population_28"]', 5, 5, 0, 32, 'hutch', 'Poke', 'web', 32, NOW() - INTERVAL '60 days', NOW() - INTERVAL '30 minutes'),
  ('750e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440004', 2, 0, 44, 62, 5400, 445, 1, 2, '["first_pig", "ten_residents", "developer"]', 1, 1, 0, 26, 'office', 'Whiskers', 'web', 18, NOW() - INTERVAL '45 days', NOW() - INTERVAL '5 hours'),
  ('750e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440005', 2, 0, 56, 78, 10200, 600, 2, 1, '["first_pig", "ten_residents", "trader", "mayor_tax"]', 4, 2, 1, 30, 'pcse', 'Nugget', 'web', 28, NOW() - INTERVAL '30 days', NOW() - INTERVAL '45 minutes'),
  ('750e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440006', 2, 0, 38, 54, 5300, 405, 1, 0, '["first_pig", "ten_residents", "decorator"]', 2, 1, 0, 20, 'park', 'Tails', 'web', 16, NOW() - INTERVAL '20 days', NOW() - INTERVAL '18 hours'),
  ('750e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440007', 1, 0, 11, 19, 2100, 160, 0, 0, '["first_pig"]', 0, 0, 0, 11, 'garden', 'Clover', 'web', 8, NOW() - INTERVAL '15 days', NOW() - INTERVAL '36 hours'),
  ('750e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440008', 1, 0, 8, 14, 1550, 110, 0, 0, '["first_pig"]', 0, 0, 0, 8, 'library', 'Spot', 'web', 6, NOW() - INTERVAL '10 days', NOW() - INTERVAL '72 hours'),
  ('750e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440009', 1, 0, 3, 7, 450, 35, 0, 0, '["first_pig"]', 0, 0, 0, 3, 'cafe', 'Pip', 'web', 4, NOW() - INTERVAL '7 days', NOW() - INTERVAL '14 hours'),
  ('750e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440010', 0, 0, 0, 0, 0, 5, 0, 0, '[]', 0, 0, 0, 0, NULL, NULL, 'web', 1, NOW() - INTERVAL '3 days', NOW() - INTERVAL '3 days')
ON CONFLICT DO NOTHING;

-- ========================================
-- PIGS (30 records across multiple games)
-- ========================================

INSERT INTO public.pigs (id, game_id, player_id, name, age_in_days, birth_date, skin, personality, favorite_snack, job, salary_per_shift, shifts_worked, happiness_level, happiness_history, earnings_total, treats_received, home_building_id, is_married, spouse_id, health_status, last_fed, last_petted, created_at, updated_at, last_activity)
VALUES
  -- Meadowbrook Valley pigs (Alice's main town)
  ('850e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Toki', 87, NOW() - INTERVAL '87 days', 'brown', '["leader", "ambitious", "friendly"]', 'carrot', 'banker', 180, 42, 92, '[{"day": 1, "value": 65}, {"day": 20, "value": 78}, {"day": 87, "value": 92}]', 7560, 15, '850e8400-e29b-41d4-a716-446655440101', true, '850e8400-e29b-41d4-a716-446655440002', 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '87 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '30 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Mochi', 85, NOW() - INTERVAL '85 days', 'white', '["artist", "curious", "shy"]', 'hay bale', 'baker', 160, 38, 88, '[{"day": 5, "value": 72}, {"day": 40, "value": 85}, {"day": 85, "value": 88}]', 6080, 12, '850e8400-e29b-41d4-a716-446655440102', true, '850e8400-e29b-41d4-a716-446655440001', 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '85 days', NOW() - INTERVAL '50 minutes', NOW() - INTERVAL '1 hour'),
  
  ('850e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Poke', 72, NOW() - INTERVAL '72 days', 'orange', '["adventurer", "bold", "outgoing"]', 'pizza', 'chef', 170, 35, 85, '[{"day": 10, "value": 68}, {"day": 50, "value": 82}, {"day": 72, "value": 85}]', 5950, 10, '850e8400-e29b-41d4-a716-446655440103', false, NULL, 'healthy', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '72 days', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
  
  ('850e8400-e29b-41d4-a716-446655440004', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Whiskers', 68, NOW() - INTERVAL '68 days', 'grey', '["scholar", "thoughtful", "introverted"]', 'oats', 'librarian', 150, 32, 80, '[{"day": 15, "value": 70}, {"day": 45, "value": 78}, {"day": 68, "value": 80}]', 4800, 8, '850e8400-e29b-41d4-a716-446655440104', false, NULL, 'healthy', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '68 days', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
  
  ('850e8400-e29b-41d4-a716-446655440005', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Pepper', 55, NOW() - INTERVAL '55 days', 'pink', '["cheerful", "energetic", "social"]', 'apple', 'baker', 160, 28, 90, '[{"day": 20, "value": 75}, {"day": 55, "value": 90}]', 4480, 14, '850e8400-e29b-41d4-a716-446655440105', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '55 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440006', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Ziggy', 42, NOW() - INTERVAL '42 days', 'gold', '["mischievous", "playful", "energetic"]', 'corn', 'toy seller', 140, 20, 88, '[{"day": 30, "value": 82}, {"day": 42, "value": 88}]', 2800, 11, '850e8400-e29b-41d4-a716-446655440106', false, NULL, 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '42 days', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '20 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440007', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Nutkin', 38, NOW() - INTERVAL '38 days', 'brown', '["curious", "clever", "timid"]', 'acorn', 'analyst', 165, 18, 82, '[{"day": 35, "value": 80}, {"day": 38, "value": 82}]', 2970, 7, '850e8400-e29b-41d4-a716-446655440107', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '38 days', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '1 hour'),
  
  -- Downtown Metro pigs (Bob's main town)
  ('850e8400-e29b-41d4-a716-446655440008', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Sterling', 62, NOW() - INTERVAL '62 days', 'silver', '["ambitious", "competitive", "strategic"]', 'truffle', 'trader', 200, 40, 91, '[{"day": 5, "value": 70}, {"day": 35, "value": 85}, {"day": 62, "value": 91}]', 8000, 18, '850e8400-e29b-41d4-a716-446655440201', true, '850e8400-e29b-41d4-a716-446655440009', 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '62 days', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '45 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440009', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Nova', 60, NOW() - INTERVAL '60 days', 'black', '["adventurous", "bold", "loyal"]', 'walnut', 'trader', 200, 38, 89, '[{"day": 10, "value": 72}, {"day": 40, "value": 86}, {"day": 60, "value": 89}]', 7600, 16, '850e8400-e29b-41d4-a716-446655440202', true, '850e8400-e29b-41d4-a716-446655440008', 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '60 days', NOW() - INTERVAL '50 minutes', NOW() - INTERVAL '50 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440010', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Rusty', 55, NOW() - INTERVAL '55 days', 'russet', '["charming", "witty", "social"]', 'pecan', 'analyst', 165, 32, 86, '[{"day": 15, "value": 75}, {"day": 45, "value": 85}, {"day": 55, "value": 86}]', 5280, 13, '850e8400-e29b-41d4-a716-446655440203', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '55 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  
  ('850e8400-e29b-41d4-a716-446655440011', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'Clover', 48, NOW() - INTERVAL '48 days', 'green', '["nature lover", "calm", "gentle"]', 'clover leaf', 'gardener', 140, 25, 84, '[{"day": 20, "value": 78}, {"day": 48, "value": 84}]', 3500, 11, '850e8400-e29b-41d4-a716-446655440204', false, NULL, 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '48 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  
  -- Pig Haven pigs (Carol's main town)
  ('850e8400-e29b-41d4-a716-446655440012', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Nugget', 95, NOW() - INTERVAL '95 days', 'gold', '["leader", "wise", "compassionate"]', 'golden grain', 'ceo', 250, 48, 95, '[{"day": 1, "value": 68}, {"day": 30, "value": 85}, {"day": 95, "value": 95}]', 12000, 25, '850e8400-e29b-41d4-a716-446655440301', true, '850e8400-e29b-41d4-a716-446655440013', 'healthy', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '95 days', NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '10 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440013', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Shimmer', 93, NOW() - INTERVAL '93 days', 'silver', '["elegant", "graceful", "kind"]', 'silken hay', 'doctor', 190, 45, 92, '[{"day": 3, "value": 72}, {"day": 50, "value": 88}, {"day": 93, "value": 92}]', 8550, 22, '850e8400-e29b-41d4-a716-446655440302', true, '850e8400-e29b-41d4-a716-446655440012', 'healthy', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '15 minutes', NOW() - INTERVAL '93 days', NOW() - INTERVAL '20 minutes', NOW() - INTERVAL '15 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440014', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Bramble', 88, NOW() - INTERVAL '88 days', 'brown', '["resourceful", "determined", "loyal"]', 'berry mix', 'farmer', 160, 42, 89, '[{"day": 8, "value": 75}, {"day": 55, "value": 86}, {"day": 88, "value": 89}]', 6720, 18, '850e8400-e29b-41d4-a716-446655440303', false, NULL, 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '88 days', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '40 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440015', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Petal', 78, NOW() - INTERVAL '78 days', 'pink', '["artistic", "expressive", "joyful"]', 'flower petals', 'artist', 170, 36, 91, '[{"day": 12, "value": 76}, {"day": 60, "value": 88}, {"day": 78, "value": 91}]', 6120, 20, '850e8400-e29b-41d4-a716-446655440304', false, NULL, 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '78 days', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '30 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440016', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'Comet', 65, NOW() - INTERVAL '65 days', 'meteor grey', '["dreamer", "imaginative", "philosophical"]', 'stardust grain', 'scholar', 155, 30, 87, '[{"day": 18, "value": 74}, {"day": 50, "value": 85}, {"day": 65, "value": 87}]', 4650, 15, '850e8400-e29b-41d4-a716-446655440305', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '65 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  
  -- Island Paradise pigs (Bob's island town)
  ('850e8400-e29b-41d4-a716-446655440017', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 'Coral', 40, NOW() - INTERVAL '40 days', 'coral pink', '["tropical", "relaxed", "friendly"]', 'coconut', 'beach host', 150, 24, 90, '[{"day": 5, "value": 78}, {"day": 25, "value": 87}, {"day": 40, "value": 90}]', 3600, 14, '850e8400-e29b-41d4-a716-446655440401', true, '850e8400-e29b-41d4-a716-446655440018', 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '40 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  
  ('850e8400-e29b-41d4-a716-446655440018', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 'Tide', 38, NOW() - INTERVAL '38 days', 'ocean blue', '["adventurous", "calm", "wise"]', 'seaweed', 'lifeguard', 155, 22, 89, '[{"day": 8, "value": 76}, {"day": 30, "value": 87}, {"day": 38, "value": 89}]', 3410, 12, '850e8400-e29b-41d4-a716-446655440402', true, '850e8400-e29b-41d4-a716-446655440017', 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '38 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '1 hour'),
  
  ('850e8400-e29b-41d4-a716-446655440019', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 'Sunny', 32, NOW() - INTERVAL '32 days', 'golden', '["cheerful", "optimistic", "playful"]', 'mango', 'bartender', 145, 19, 88, '[{"day": 10, "value": 80}, {"day": 32, "value": 88}]', 2755, 10, '850e8400-e29b-41d4-a716-446655440403', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '32 days', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes'),
  
  -- Mini Test pigs (Carol's sandbox)
  ('850e8400-e29b-41d4-a716-446655440020', '650e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440003', 'Test', 12, NOW() - INTERVAL '12 days', 'brown', '["curious", "young"]', 'grain', NULL, 0, 0, 65, '[{"day": 1, "value": 55}, {"day": 12, "value": 65}]', 0, 2, '850e8400-e29b-41d4-a716-446655440501', false, NULL, 'healthy', NOW() - INTERVAL '20 hours', NOW() - INTERVAL '20 hours', NOW() - INTERVAL '12 days', NOW() - INTERVAL '20 hours', NOW() - INTERVAL '20 hours'),
  
  -- Developer City pigs (Dave)
  ('850e8400-e29b-41d4-a716-446655440021', '650e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440004', 'Code', 78, NOW() - INTERVAL '78 days', 'tech blue', '["intelligent", "focused"]', 'code snack', 'coder', 180, 35, 86, '[{"day": 5, "value": 70}, {"day": 40, "value": 82}, {"day": 78, "value": 86}]', 6300, 12, '850e8400-e29b-41d4-a716-446655440601', false, NULL, 'healthy', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '78 days', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
  
  -- Economy Prime pigs (Emma)
  ('850e8400-e29b-41d4-a716-446655440022', '650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 'Profit', 58, NOW() - INTERVAL '58 days', 'gold', '["shrewd", "ambitious"]', 'investment grain', 'banker', 220, 42, 92, '[{"day": 5, "value": 72}, {"day": 35, "value": 88}, {"day": 58, "value": 92}]', 9240, 16, '850e8400-e29b-41d4-a716-446655440701', true, '850e8400-e29b-41d4-a716-446655440023', 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '58 days', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '30 minutes'),
  
  ('850e8400-e29b-41d4-a716-446655440023', '650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 'Capital', 56, NOW() - INTERVAL '56 days', 'silver', '["strategic", "confident"]', 'dividend grain', 'trader', 210, 40, 90, '[{"day": 8, "value": 74}, {"day": 38, "value": 87}, {"day": 56, "value": 90}]', 8400, 15, '850e8400-e29b-41d4-a716-446655440702', true, '850e8400-e29b-41d4-a716-446655440022', 'healthy', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '56 days', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '30 minutes'),
  
  -- Aesthetic Haven pigs (Felix)
  ('850e8400-e29b-41d4-a716-446655440024', '650e8400-e29b-41d4-a716-446655440011', '550e8400-e29b-41d4-a716-446655440006', 'Beauty', 48, NOW() - INTERVAL '48 days', 'rose gold', '["artistic", "refined"]', 'rose petals', 'designer', 165, 28, 89, '[{"day": 10, "value": 76}, {"day": 35, "value": 86}, {"day": 48, "value": 89}]', 4620, 13, '850e8400-e29b-41d4-a716-446655440801', false, NULL, 'healthy', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '48 days', NOW() - INTERVAL '1.5 hours', NOW() - INTERVAL '1 hour'),
  
  -- Explorer's Map pigs (Grace)
  ('850e8400-e29b-41d4-a716-446655440025', '650e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440007', 'Explorer', 31, NOW() - INTERVAL '31 days', 'adventurer tan', '["curious", "brave"]', 'map seeds', NULL, 0, 0, 78, '[{"day": 1, "value": 65}, {"day": 20, "value": 75}, {"day": 31, "value": 78}]', 0, 5, '850e8400-e29b-41d4-a716-446655440901', false, NULL, 'healthy', NOW() - INTERVAL '24 hours', NOW() - INTERVAL '20 hours', NOW() - INTERVAL '31 days', NOW() - INTERVAL '20 hours', NOW() - INTERVAL '18 hours'),
  
  -- Strategy Nexus pigs (Henry)
  ('850e8400-e29b-41d4-a716-446655440026', '650e8400-e29b-41d4-a716-446655440014', '550e8400-e29b-41d4-a716-446655440008', 'Strategic', 19, NOW() - INTERVAL '19 days', 'tactical grey', '["smart", "calculated"]', 'plan grain', NULL, 0, 0, 72, '[{"day": 1, "value": 60}, {"day": 19, "value": 72}]', 0, 3, '850e8400-e29b-41d4-a716-446655440a01', false, NULL, 'healthy', NOW() - INTERVAL '48 hours', NOW() - INTERVAL '48 hours', NOW() - INTERVAL '19 days', NOW() - INTERVAL '48 hours', NOW() - INTERVAL '48 hours'),
  
  -- Creative Sandbox pigs (Iris)
  ('850e8400-e29b-41d4-a716-446655440027', '650e8400-e29b-41d4-a716-446655440015', '550e8400-e29b-41d4-a716-446655440009', 'First', 8, NOW() - INTERVAL '8 days', 'newborn pink', '["curious", "playful"]', 'corn', NULL, 0, 0, 60, '[{"day": 1, "value": 55}, {"day": 8, "value": 60}]', 0, 1, '850e8400-e29b-41d4-a716-446655440b01', false, NULL, 'healthy', NOW() - INTERVAL '8 hours', NOW() - INTERVAL '8 hours', NOW() - INTERVAL '8 days', NOW() - INTERVAL '8 hours', NOW() - INTERVAL '8 hours')
ON CONFLICT DO NOTHING;

-- ========================================
-- PIG ACHIEVEMENTS (15 records)
-- ========================================

INSERT INTO public.pig_achievements (id, game_id, pig_id, player_id, achievement_type, achievement_name, description, earned_on, points_awarded)
VALUES
  ('950e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'career', 'Banker', 'Worked 40+ shifts as a banker', NOW() - INTERVAL '15 days', 50),
  ('950e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'financial', 'High Earner', 'Earned over 7000 coins', NOW() - INTERVAL '20 days', 75),
  ('950e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'social', 'Married', 'Got married to another pig', NOW() - INTERVAL '30 days', 100),
  ('950e8400-e29b-41d4-a716-446655440004', '650e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', 'career', 'Baker', 'Worked 35+ shifts as a baker', NOW() - INTERVAL '18 days', 50),
  ('950e8400-e29b-41d4-a716-446655440005', '650e8400-e29b-41d4-a716-446655440001', '850e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440001', 'happiness', 'Very Happy', 'Reached 85+ happiness', NOW() - INTERVAL '25 days', 40),
  ('950e8400-e29b-41d4-a716-446655440006', '650e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440002', 'financial', 'Trader Elite', 'Earned 8000+ coins as trader', NOW() - INTERVAL '10 days', 100),
  ('950e8400-e29b-41d4-a716-446655440007', '650e8400-e29b-41d4-a716-446655440003', '850e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440002', 'social', 'Married', 'Got married to another pig', NOW() - INTERVAL '8 days', 100),
  ('950e8400-e29b-41d4-a716-446655440008', '650e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440003', 'career', 'CEO', 'Became CEO of a major business', NOW() - INTERVAL '5 days', 150),
  ('950e8400-e29b-41d4-a716-446655440009', '650e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440003', 'happiness', 'Ecstatically Happy', 'Reached 95+ happiness', NOW() - INTERVAL '3 days', 75),
  ('950e8400-e29b-41d4-a716-446655440010', '650e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440012', '550e8400-e29b-41d4-a716-446655440003', 'social', 'Married', 'Got married to another pig', NOW() - INTERVAL '20 days', 100),
  ('950e8400-e29b-41d4-a716-446655440011', '650e8400-e29b-41d4-a716-446655440005', '850e8400-e29b-41d4-a716-446655440013', '550e8400-e29b-41d4-a716-446655440003', 'career', 'Doctor', 'Worked as a doctor helping the town', NOW() - INTERVAL '15 days', 125),
  ('950e8400-e29b-41d4-a716-446655440012', '650e8400-e29b-41d4-a716-446655440004', '850e8400-e29b-41d4-a716-446655440017', '550e8400-e29b-41d4-a716-446655440002', 'social', 'Married', 'Got married to another pig', NOW() - INTERVAL '12 days', 100),
  ('950e8400-e29b-41d4-a716-446655440013', '650e8400-e29b-41d4-a716-446655440009', '850e8400-e29b-41d4-a716-446655440022', '550e8400-e29b-41d4-a716-446655440005', 'financial', 'Investment Mogul', 'Accumulated massive wealth', NOW() - INTERVAL '6 days', 150),
  ('950e8400-e29b-41d4-a716-446655440014', '650e8400-e29b-41d4-a716-446655440009', '850e8400-e29b-41d4-a716-446655440022', '550e8400-e29b-41d4-a716-446655440005', 'social', 'Married', 'Got married to another pig', NOW() - INTERVAL '15 days', 100),
  ('950e8400-e29b-41d4-a716-446655440015', '650e8400-e29b-41d4-a716-446655440011', '850e8400-e29b-41d4-a716-446655440024', '550e8400-e29b-41d4-a716-446655440006', 'career', 'Designer', 'Worked as a designer creating beauty', NOW() - INTERVAL '8 days', 75)
ON CONFLICT DO NOTHING;

-- ========================================
-- GAME SAVE HISTORY (20+ records)
-- ========================================

INSERT INTO public.game_save_history (id, game_id, player_id, version, state, change_summary, platform, created_at)
VALUES
  -- Meadowbrook Valley save history
  ('a50e8400-e29b-41d4-a716-446655440001', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 1, '{"day":1,"coins":100,"pigs":2,"buildings":5}', 'Initial save', 'web', NOW() - INTERVAL '87 days'),
  ('a50e8400-e29b-41d4-a716-446655440002', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 2, '{"day":5,"coins":250,"pigs":3,"buildings":8}', 'Early expansion', 'web', NOW() - INTERVAL '82 days'),
  ('a50e8400-e29b-41d4-a716-446655440003', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 10, '{"day":15,"coins":800,"pigs":8,"buildings":15}', 'Reached 8 residents', 'web', NOW() - INTERVAL '72 days'),
  ('a50e8400-e29b-41d4-a716-446655440004', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 25, '{"day":30,"coins":1900,"pigs":12,"buildings":22}', 'Opened first business', 'web', NOW() - INTERVAL '57 days'),
  ('a50e8400-e29b-41d4-a716-446655440005', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 50, '{"day":60,"coins":3500,"pigs":15,"buildings":26}', 'Established economy', 'web', NOW() - INTERVAL '27 days'),
  ('a50e8400-e29b-41d4-a716-446655440006', '650e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 87, '{"day":87,"coins":4250,"pigs":16,"buildings":28}', 'Current progress', 'web', NOW() - INTERVAL '2 hours'),
  
  -- Downtown Metro save history
  ('a50e8400-e29b-41d4-a716-446655440007', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 1, '{"day":1,"coins":150,"pigs":2,"buildings":6}', 'Initial city save', 'mac', NOW() - INTERVAL '62 days'),
  ('a50e8400-e29b-41d4-a716-446655440008', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 15, '{"day":20,"coins":1200,"pigs":10,"buildings":18}', 'Growing downtown', 'mac', NOW() - INTERVAL '42 days'),
  ('a50e8400-e29b-41d4-a716-446655440009', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 40, '{"day":45,"coins":3800,"pigs":18,"buildings":30}', 'Trading hub established', 'mac', NOW() - INTERVAL '17 days'),
  ('a50e8400-e29b-41d4-a716-446655440010', '650e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 62, '{"day":62,"coins":5890,"pigs":22,"buildings":35}', 'Major city milestone', 'mac', NOW() - INTERVAL '1 hour'),
  
  -- Pig Haven save history
  ('a50e8400-e29b-41d4-a716-446655440011', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 1, '{"day":1,"coins":100,"pigs":2,"buildings":5}', 'First sanctuary', 'web', NOW() - INTERVAL '95 days'),
  ('a50e8400-e29b-41d4-a716-446655440012', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 30, '{"day":35,"coins":2100,"pigs":14,"buildings":20}', 'Population growth', 'web', NOW() - INTERVAL '60 days'),
  ('a50e8400-e29b-41d4-a716-446655440013', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 60, '{"day":70,"coins":5200,"pigs":23,"buildings":38}', 'Peak sanctuary', 'web', NOW() - INTERVAL '17 days'),
  ('a50e8400-e29b-41d4-a716-446655440014', '650e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 95, '{"day":95,"coins":6450,"pigs":28,"buildings":42}', 'Full capacity', 'web', NOW() - INTERVAL '30 minutes'),
  
  -- Island Paradise save history
  ('a50e8400-e29b-41d4-a716-446655440015', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 1, '{"day":1,"coins":200,"pigs":2,"buildings":5}', 'Island foundation', 'web', NOW() - INTERVAL '40 days'),
  ('a50e8400-e29b-41d4-a716-446655440016', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 20, '{"day":25,"coins":1500,"pigs":8,"buildings":12}', 'Resort development', 'web', NOW() - INTERVAL '15 days'),
  ('a50e8400-e29b-41d4-a716-446655440017', '650e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 40, '{"day":40,"coins":3100,"pigs":12,"buildings":18}', 'Full resort operational', 'web', NOW() - INTERVAL '3 days'),
  
  -- Economy Prime save history
  ('a50e8400-e29b-41d4-a716-446655440018', '650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 1, '{"day":1,"coins":300,"pigs":3,"buildings":8}', 'Economic start', 'web', NOW() - INTERVAL '58 days'),
  ('a50e8400-e29b-41d4-a716-446655440019', '650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 30, '{"day":35,"coins":3200,"pigs":16,"buildings":25}', 'Trading active', 'web', NOW() - INTERVAL '23 days'),
  ('a50e8400-e29b-41d4-a716-446655440020', '650e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 58, '{"day":58,"coins":7200,"pigs":25,"buildings":38}', 'Economic peak', 'web', NOW() - INTERVAL '45 minutes')
ON CONFLICT DO NOTHING;

-- ========================================
-- PLAYER DEVICES (10 records - track cross-device play)
-- ========================================

INSERT INTO public.player_devices (id, player_id, device_id, device_name, device_type, os, browser, last_active, created_at)
VALUES
  ('b50e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'dev-alice-web', 'Alice MacBook Chrome', 'web', 'macOS', 'Chrome', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '90 days'),
  ('b50e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440002', 'dev-bob-mac', 'Bob Desktop App', 'desktop', 'macOS', NULL, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '75 days'),
  ('b50e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'dev-bob-web', 'Bob Web Browser', 'web', 'Windows', 'Firefox', NOW() - INTERVAL '20 days', NOW() - INTERVAL '70 days'),
  ('b50e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440003', 'dev-carol-web', 'Carol iPhone Safari', 'web', 'iOS', 'Safari', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '60 days'),
  ('b50e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440003', 'dev-carol-mac', 'Carol iMac Chrome', 'web', 'macOS', 'Chrome', NOW() - INTERVAL '30 minutes', NOW() - INTERVAL '55 days'),
  ('b50e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440004', 'dev-dave-web', 'Dave Web Dev', 'web', 'Linux', 'Chrome', NOW() - INTERVAL '5 hours', NOW() - INTERVAL '45 days'),
  ('b50e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440005', 'dev-emma-web', 'Emma Laptop', 'web', 'Windows', 'Edge', NOW() - INTERVAL '45 minutes', NOW() - INTERVAL '30 days'),
  ('b50e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440006', 'dev-felix-web', 'Felix Design Mac', 'web', 'macOS', 'Chrome', NOW() - INTERVAL '18 hours', NOW() - INTERVAL '20 days'),
  ('b50e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440007', 'dev-grace-phone', 'Grace Mobile Browser', 'web', 'Android', 'Chrome', NOW() - INTERVAL '36 hours', NOW() - INTERVAL '15 days'),
  ('b50e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440008', 'dev-henry-web', 'Henry Tablet', 'web', 'iPadOS', 'Safari', NOW() - INTERVAL '72 hours', NOW() - INTERVAL '10 days')
ON CONFLICT DO NOTHING;

-- ========================================
-- SUMMARY
-- ========================================
-- Total Records Added:
-- Players: 10
-- Player Games: 15
-- Player Stats: 10
-- Pigs: 27
-- Pig Achievements: 15
-- Game Save History: 20
-- Player Devices: 10
-- Total: 107 records

COMMIT;
