-- Workbook product identities and simulation-only price/stock/boost rules. The private
-- legacy catalog stays the purchase lookup. New grocery values are mirrored from the public
-- versioned definitions; the workbook contains no financial, stock or health-effect values.
create table public.grocery_product_definitions (
  sku text primary key check (sku ~ '^grocery_[a-z0-9_]{1,14}_[0-9a-f]{16}$' and length(sku) <= 40),
  definition_version integer not null check (definition_version > 0),
  display_name text not null check (length(display_name) between 1 and 240),
  department text not null check (length(department) between 1 and 120),
  category text not null check (length(category) between 1 and 120),
  unit text not null check (length(unit) between 1 and 120),
  source_workbook text not null check (length(source_workbook) between 1 and 240),
  source_sheet text not null check (length(source_sheet) between 1 and 120),
  source_row integer not null check (source_row >= 1),
  icon text not null check (length(icon) between 1 and 20),
  shop_types text[] not null check (cardinality(shop_types) > 0 and shop_types <@ array['store','misomarket','market','clover-produce-stand']),
  price_coins integer not null check (price_coins between 1 and 100000),
  unit_cost_coins integer not null check (unit_cost_coins between 1 and price_coins),
  initial_stock integer not null check (initial_stock between 1 and 100000),
  reorder_at integer not null check (reorder_at between 0 and initial_stock),
  meal_boost integer not null check (meal_boost between 0 and 100),
  joy_boost integer not null check (joy_boost between 0 and 100),
  water_boost integer not null check (water_boost between 0 and 100),
  created_at timestamptz not null default clock_timestamp(),
  unique (source_workbook, source_sheet, source_row, definition_version)
);

insert into public.grocery_product_definitions
  (sku, definition_version, display_name, department, category, unit, source_workbook, source_sheet, source_row, icon, shop_types, price_coins, unit_cost_coins, initial_stock, reorder_at, meal_boost, joy_boost, water_boost) values
  ('grocery_gala_apples_96c0625f8dd7f180', 1, 'Gala apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 5, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fuji_apples_70edb23ef6136422', 1, 'Fuji apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 6, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_honeycrisp_app_72df213fa3f26c29', 1, 'Honeycrisp apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 7, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_granny_smith_a_af62e6eb286aca1f', 1, 'Granny Smith apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 8, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pink_lady_appl_bbc152c9c5d53e38', 1, 'Pink Lady apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 9, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_delicious_a0651a37fd767f53', 1, 'Red Delicious apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 10, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_golden_delicio_acf1b6474b51397d', 1, 'Golden Delicious apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 11, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mcintosh_apple_ef74b41b3ce56248', 1, 'McIntosh apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 12, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cosmic_crisp_a_edcbed64e8ea8485', 1, 'Cosmic Crisp apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 13, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_envy_apples_ce61f7b44a5cceeb', 1, 'Envy apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 14, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_ambrosia_apple_c265e4d021495377', 1, 'Ambrosia apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 15, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_braeburn_apple_e8951aee46b976ff', 1, 'Braeburn apples', 'Produce', 'Apples', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 16, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_bosc_pears_d49e81bdc93c320a', 1, 'Bosc pears', 'Produce', 'Pears', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 17, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_bartlett_pears_26131d85adf4f747', 1, 'Bartlett pears', 'Produce', 'Pears', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 18, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_anjou_pears_5525ada5d172677e', 1, 'Anjou pears', 'Produce', 'Pears', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 19, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_asian_pears_f5be8b16345153dd', 1, 'Asian pears', 'Produce', 'Pears', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 20, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_comice_pears_81f9f5131804ccae', 1, 'Comice pears', 'Produce', 'Pears', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 21, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_navel_orange_e929016b8f76ed44', 1, 'Navel orange', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 22, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_valencia_orang_b28323ecc7d4e93d', 1, 'Valencia orange', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 23, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_blood_orange_1937f8d06455784a', 1, 'Blood orange', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 24, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_clementine_6f8454db96a43648', 1, 'Clementine', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 25, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mandarin_fb548136d28edb7f', 1, 'Mandarin', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 26, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_tangerine_a254456481bcf2e4', 1, 'Tangerine', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 27, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_lemon_44d3e1ca4b54a239', 1, 'Lemon', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 28, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_meyer_lemon_e3bc6e02d5e252c2', 1, 'Meyer lemon', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 29, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_lime_151a2bcac0b38cab', 1, 'Lime', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 30, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_key_lime_6c41295e27085916', 1, 'Key lime', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 31, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pink_grapefrui_225f57acc7915a3d', 1, 'Pink grapefruit', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 32, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_white_grapefru_2a3134767f68c98f', 1, 'White grapefruit', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 33, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pomelo_b9ccfb122f044f03', 1, 'Pomelo', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 34, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_tangelo_d0c038fdf72a4aba', 1, 'Tangelo', 'Produce', 'Citrus', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 35, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_strawberries_5c69d1dc75a368c8', 1, 'Strawberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 36, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_blueberries_66f4ca61b2339977', 1, 'Blueberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 37, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_blackberries_4ef3dda5f714eb8e', 1, 'Blackberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 38, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_raspberries_cdf957a4e0eeb65e', 1, 'Raspberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 39, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cranberries_8015e189e15702f8', 1, 'Cranberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 40, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_gooseberries_445909bfccb981e9', 1, 'Gooseberries', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 41, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_currants_b11c489f7489b6e1', 1, 'Red currants', 'Produce', 'Berries', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 42, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yellow_peaches_d3faa5828e37d2d1', 1, 'Yellow peaches', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 43, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_white_peaches_451e3d8a75996e9e', 1, 'White peaches', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 44, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_nectarines_211f141e66051d68', 1, 'Nectarines', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 45, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_apricots_23b9b3f575c93dc3', 1, 'Apricots', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 46, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_plums_78b6d7cfa95561a2', 1, 'Red plums', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 47, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_black_plums_65119ead7afc95e1', 1, 'Black plums', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 48, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pluots_5008091fc00955d7', 1, 'Pluots', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 49, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rainier_cherri_9490435ebd0ae3b5', 1, 'Rainier cherries', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 50, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sweet_cherries_baf3e6cd5d1bb3b5', 1, 'Sweet cherries', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 51, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sour_cherries_ff03919692f6be8c', 1, 'Sour cherries', 'Produce', 'Stone fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 52, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_seedless_g_fbf6af56a6756361', 1, 'Red seedless grapes', 'Produce', 'Grapes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 53, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_seedless_db0032d37f8e2700', 1, 'Green seedless grapes', 'Produce', 'Grapes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 54, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_black_seedless_339fac45e390209e', 1, 'Black seedless grapes', 'Produce', 'Grapes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 55, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cotton_candy_g_64e1424efd85bc21', 1, 'Cotton candy grapes', 'Produce', 'Grapes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 56, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_concord_grapes_506505234b1c4247', 1, 'Concord grapes', 'Produce', 'Grapes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 57, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_watermelon_5dffab7276648a24', 1, 'Watermelon', 'Produce', 'Melons', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 58, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mini_watermelo_9596ad36b238ba6f', 1, 'Mini watermelon', 'Produce', 'Melons', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 59, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_honeydew_3043383173e383f7', 1, 'Honeydew', 'Produce', 'Melons', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 60, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cantaloupe_9f727929d42d86e2', 1, 'Cantaloupe', 'Produce', 'Melons', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 61, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_canary_melon_5c3886157533010e', 1, 'Canary melon', 'Produce', 'Melons', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 62, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_banana_2512d526c66da348', 1, 'Banana', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 63, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_plantain_0ae9c2c2e47078c3', 1, 'Plantain', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 64, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_banana_3fac599297aacb05', 1, 'Red banana', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 65, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mango_1705161e31538efd', 1, 'Mango', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 66, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_honey_mango_ceddd912ebb87e30', 1, 'Honey mango', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 67, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pineapple_581e215bed379060', 1, 'Pineapple', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 68, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_papaya_98fa4a51d37710f2', 1, 'Papaya', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 69, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_kiwi_cae0deca78c847e7', 1, 'Kiwi', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 70, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_gold_kiwi_5055a74df69abc9b', 1, 'Gold kiwi', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 71, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_dragon_fruit_776644769ab3fe49', 1, 'Dragon fruit', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 72, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_coconut_aa96959a062eaf8d', 1, 'Coconut', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 73, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_passion_fruit_6d7ee12431de3bca', 1, 'Passion fruit', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 74, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_guava_2f79c88c99423365', 1, 'Guava', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 75, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_star_fruit_cbded553d8e38c64', 1, 'Star fruit', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 76, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pomegranate_1a2ea1feacc4c81c', 1, 'Pomegranate', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 77, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_persimmon_2ed16d75a17a349a', 1, 'Persimmon', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 78, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_avocado_d3934e072093b027', 1, 'Avocado', 'Produce', 'Tropical fruit', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 79, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_lychees_d9def0ff74e4307c', 1, 'Lychees', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 80, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rambutan_f15728811dbd402a', 1, 'Rambutan', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 81, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fresh_figs_5b03205733ce029b', 1, 'Fresh figs', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 82, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_jackfruit_a9d946dfce344dec', 1, 'Jackfruit', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 83, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_kumquats_c19bb791bffeaf7b', 1, 'Kumquats', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 84, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_prickly_pears_14e5c6ae051cd0af', 1, 'Prickly pears', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 85, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_dates_524db464654490e9', 1, 'Dates', 'Produce', 'Specialty fruit', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 86, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_kale_98f824d9e7076568', 1, 'Kale', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 87, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_curly_kale_76a219f232a701e0', 1, 'Curly kale', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 88, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_collard_greens_d539b8eb06249e23', 1, 'Collard greens', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 89, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_swiss_chard_b540e1e56230caa4', 1, 'Swiss chard', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 90, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_spinach_22fdffdaedc828db', 1, 'Spinach', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 91, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mustard_greens_1fd7810a4fa8efb1', 1, 'Mustard greens', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 92, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_turnip_greens_81b61a29dcffca3d', 1, 'Turnip greens', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 93, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_watercress_5ef295da4b4b231b', 1, 'Watercress', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 94, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_dandelion_gree_11042d08c2d77418', 1, 'Dandelion greens', 'Produce', 'Greens', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 95, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_romaine_1c350a976fed27bd', 1, 'Romaine', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 96, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_iceberg_245a1dff28bb7b1f', 1, 'Iceberg', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 97, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_butter_lettuce_810fe36400000490', 1, 'Butter lettuce', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 98, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_leaf_lettu_a433bb49b12564bc', 1, 'Red leaf lettuce', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 99, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_leaf_let_b9de2b45e5229dbc', 1, 'Green leaf lettuce', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 100, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_radicchio_b5a60232f41d662f', 1, 'Radicchio', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 101, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_endive_84b1a1c11263bc68', 1, 'Endive', 'Produce', 'Lettuce', 'head', 'Grocery_Inventory.xlsx', 'Inventory', 102, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_baby_spinach_3e008e2e51d3a65d', 1, 'Baby spinach', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 103, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_arugula_526f98b01889341a', 1, 'Arugula', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 104, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_spring_mix_090676e4e703bbf7', 1, 'Spring mix', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 105, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_baby_kale_60739c85587807b6', 1, 'Baby kale', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 106, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_coleslaw_mix_ff5802b1cec6eac9', 1, 'Coleslaw mix', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 107, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_caesar_salad_k_7c6073aba064bee1', 1, 'Caesar salad kit', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 108, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_southwest_sala_631eca5ff9c8cb46', 1, 'Southwest salad kit', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 109, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_broccoli_slaw_337628f0a7b8bc1e', 1, 'Broccoli slaw', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 110, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_shredded_lettu_ae2a97ca7d7836d7', 1, 'Shredded lettuce', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 111, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_power_greens_e822b35d3ad545ea', 1, 'Power greens', 'Produce', 'Salad mixes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 112, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_carrots_46ee505c260d902a', 1, 'Carrots', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 113, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rainbow_carrot_fd709f9b2058077a', 1, 'Rainbow carrots', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 114, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_parsnips_ef5e657248a8e696', 1, 'Parsnips', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 115, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_turnips_25caf331268a669d', 1, 'Turnips', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 116, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rutabagas_fcdfa973b89692c5', 1, 'Rutabagas', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 117, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_beets_f84db69514092e92', 1, 'Red beets', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 118, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_golden_beets_09b4646dee477b8a', 1, 'Golden beets', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 119, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_radishes_450ff0cda2de17fa', 1, 'Radishes', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 120, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_daikon_a9f8663267dff436', 1, 'Daikon', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 121, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_celeriac_cfb4682ffe8a0826', 1, 'Celeriac', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 122, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_jicama_45e9ffb83afc9951', 1, 'Jicama', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 123, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yuca_158dd2a47f841f66', 1, 'Yuca', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 124, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_taro_deeac4673b940f36', 1, 'Taro', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 125, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fresh_ginger_5d235e4589702e82', 1, 'Fresh ginger', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 126, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fresh_turmeric_c24dfe9a933313d4', 1, 'Fresh turmeric', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 127, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_horseradish_ro_0c5ceb46d4f25a2e', 1, 'Horseradish root', 'Produce', 'Roots', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 128, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_russet_potatoe_c36ca36b404985e8', 1, 'Russet potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 129, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yukon_gold_pot_9310b6d14ceed021', 1, 'Yukon Gold potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 130, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_potatoes_7668ec9f07ca4fc8', 1, 'Red potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 131, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fingerling_pot_5a5c390060141f11', 1, 'Fingerling potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 132, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_purple_potatoe_4b8a1b42560dfac8', 1, 'Purple potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 133, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_baby_gold_pota_cc32c2ceae2a05c3', 1, 'Baby gold potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 134, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sweet_potatoes_39e47041560a2fa7', 1, 'Sweet potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 135, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_white_sweet_po_070c575cfda44c98', 1, 'White sweet potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 136, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_japanese_sweet_20dcdda712d76c31', 1, 'Japanese sweet potatoes', 'Produce', 'Potatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 137, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yellow_onions_fa4b584086deab02', 1, 'Yellow onions', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 138, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_onions_dd62a26a627e9b14', 1, 'Red onions', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 139, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_white_onions_37fd7fdf64bfaa55', 1, 'White onions', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 140, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sweet_onions_f4e41dbd1cdbae9e', 1, 'Sweet onions', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 141, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pearl_onions_25dbd37e68f44f99', 1, 'Pearl onions', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 142, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_shallots_d03ee5f422b3e17e', 1, 'Shallots', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 143, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_leeks_3663a161095948b5', 1, 'Leeks', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 144, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_garlic_bb23e51dcba6fad2', 1, 'Garlic', 'Produce', 'Alliums', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 145, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_broccoli_08d397c80551036b', 1, 'Broccoli', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 146, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cauliflower_dcfb6b0da8959409', 1, 'Cauliflower', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 147, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_cabbage_70d65f813052ec48', 1, 'Green cabbage', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 148, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_cabbage_9c00f66925e935d9', 1, 'Red cabbage', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 149, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_napa_cabbage_c92c4e8c434f6c12', 1, 'Napa cabbage', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 150, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_savoy_cabbage_635eb5fec9dfbb7a', 1, 'Savoy cabbage', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 151, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_bok_choy_5d2ff1bf9ce5f145', 1, 'Bok choy', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 152, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_kohlrabi_2175b1c6096d06c7', 1, 'Kohlrabi', 'Produce', 'Crucifers', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 153, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_brussels_sprou_30094b789a643807', 1, 'Brussels sprouts', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 154, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_beans_fda389869e79eb2b', 1, 'Green beans', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 155, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_wax_beans_59a4bb8d4027048c', 1, 'Wax beans', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 156, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_snow_peas_3e5af63f5b5fb995', 1, 'Snow peas', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 157, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sugar_snap_pea_379c23be870f5f6e', 1, 'Sugar snap peas', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 158, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_english_peas_405a1ba55ac03a9c', 1, 'English peas', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 159, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_asparagus_a7d6994075489a2b', 1, 'Asparagus', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 160, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_okra_c9fb9ecc310f7184', 1, 'Okra', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 161, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rhubarb_57b7cf6dfee3b679', 1, 'Rhubarb', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 162, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_tomatillos_eec474d04dd67ba6', 1, 'Tomatillos', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 163, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_eggplant_184c9b1651fffc5b', 1, 'Eggplant', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 164, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_japanese_eggpl_aa607fc8681a606e', 1, 'Japanese eggplant', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 165, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_zucchini_3beda7edff80e9c7', 1, 'Zucchini', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 166, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yellow_squash_f28a379275702979', 1, 'Yellow squash', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 167, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_chayote_94b7eb907b9e9d85', 1, 'Chayote', 'Produce', 'Vegetables', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 168, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_celery_3e007385d506d4fe', 1, 'Celery', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 169, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fennel_4df5ebb1f831863b', 1, 'Fennel', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 170, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_globe_artichok_8b9d88af0078d94a', 1, 'Globe artichoke', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 171, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_corn_on_the_co_bd56d77c3963b808', 1, 'Corn on the cob', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 172, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_english_cucumb_c8d227a9fcfccc52', 1, 'English cucumber', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 173, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_persian_cucumb_b897f23fb5b25c64', 1, 'Persian cucumber', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 174, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cucumber_e3369a015cf08116', 1, 'Cucumber', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 175, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_acorn_squash_e7fc4bbc53884502', 1, 'Acorn squash', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 176, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_butternut_squa_42ec8f0165a7fadf', 1, 'Butternut squash', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 177, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_spaghetti_squa_0d42786f75d7dd0c', 1, 'Spaghetti squash', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 178, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pumpkin_985248e272e00d7d', 1, 'Pumpkin', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 179, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_delicata_squas_cd96daef0d5963e4', 1, 'Delicata squash', 'Produce', 'Vegetables', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 180, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_roma_tomatoes_7d8aae12c740a5c5', 1, 'Roma tomatoes', 'Produce', 'Tomatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 181, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_heirloom_tomat_e4374bc0afc269f0', 1, 'Heirloom tomatoes', 'Produce', 'Tomatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 182, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_beefsteak_toma_d5956e30a18a7eb9', 1, 'Beefsteak tomatoes', 'Produce', 'Tomatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 183, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_vine_ripened_t_6ae4f4c5cd067a95', 1, 'Vine-ripened tomatoes', 'Produce', 'Tomatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 184, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_tomatoes_290014cdfd0fbc2d', 1, 'Green tomatoes', 'Produce', 'Tomatoes', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 185, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_bell_pep_9d26740542d6d29b', 1, 'Green bell peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 186, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_yellow_bell_pe_52448773458cdf95', 1, 'Yellow bell peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 187, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_orange_bell_pe_9910a6279cd13749', 1, 'Orange bell peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 188, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_red_bell_peppe_1b6a45e1590b4632', 1, 'Red bell peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 189, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mini_sweet_pep_38b355addcd2573e', 1, 'Mini sweet peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 190, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_jalapeno_peppe_d931e1c78bc500c0', 1, 'Jalapeño peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 191, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_serrano_pepper_7359fe371fed283e', 1, 'Serrano peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 192, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_poblano_pepper_277eb0688482ffb0', 1, 'Poblano peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 193, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_habanero_peppe_821c7fab33115631', 1, 'Habanero peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 194, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_anaheim_pepper_8126c1b6eb60913f', 1, 'Anaheim peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 195, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_thai_chile_pep_f5bf077d1bed8d24', 1, 'Thai chile peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 196, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_shishito_peppe_da2ebfa5a563dc9e', 1, 'Shishito peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 197, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_banana_peppers_3f943848559f5ca3', 1, 'Banana peppers', 'Produce', 'Peppers', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 198, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cherry_tomatoe_f23c7d4cd75e1d46', 1, 'Cherry tomatoes', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 199, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_grape_tomatoes_4285c80e6bd7345d', 1, 'Grape tomatoes', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 200, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_baby_carrots_0f19643fc53e67b3', 1, 'Baby carrots', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 201, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_bean_sprouts_c564005046ba219c', 1, 'Bean sprouts', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 202, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_alfalfa_sprout_7de3f8049b5d189e', 1, 'Alfalfa sprouts', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 203, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_microgreens_072fbc6ea4caf54d', 1, 'Microgreens', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 204, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_broccoli_flore_ef5ca32af6090010', 1, 'Broccoli florets', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 205, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cauliflower_ri_ac4d0fd7638b202e', 1, 'Cauliflower rice', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 206, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_peeled_garlic_460bd657806afcfe', 1, 'Peeled garlic', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 207, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_pineapple_chun_67b3ea825b892e3f', 1, 'Pineapple chunks', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 208, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_watermelon_cub_db761af176980b69', 1, 'Watermelon cubes', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 209, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_fruit_salad_3866b355e6ac3ff6', 1, 'Fruit salad', 'Produce', 'Packed produce', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 210, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_white_button_m_b460eb4fb6bbe3a4', 1, 'White button mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 211, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cremini_mushro_c720ba68bbd5693e', 1, 'Cremini mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 212, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_portobello_mus_9bf86a4500472cdf', 1, 'Portobello mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 213, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_shiitake_mushr_3bd849fa9abb9c6e', 1, 'Shiitake mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 214, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_oyster_mushroo_512b521958cbb7a6', 1, 'Oyster mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 215, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_enoki_mushroom_2cfec257e259c0e4', 1, 'Enoki mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 216, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_maitake_mushro_7cf6604fc16fcc50', 1, 'Maitake mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 217, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_king_oyster_mu_89dfd3183b60aa9d', 1, 'King oyster mushrooms', 'Produce', 'Mushrooms', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 218, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_basil_053bf0a06e0aa6e0', 1, 'Basil', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 219, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_thai_basil_b057b5dda611bd7e', 1, 'Thai basil', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 220, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_cilantro_6838ffbac4cde4b1', 1, 'Cilantro', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 221, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_italian_parsle_0baa1a1dc357f1d3', 1, 'Italian parsley', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 222, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_curly_parsley_a6c644c94dcea5b6', 1, 'Curly parsley', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 223, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_dill_d46def4f47e8df1b', 1, 'Dill', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 224, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_rosemary_f78ccd802cfdcfca', 1, 'Rosemary', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 225, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_thyme_f790c85d8758625d', 1, 'Thyme', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 226, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_sage_d9f3f99d011c4fd4', 1, 'Sage', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 227, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_mint_7f6841523167ebac', 1, 'Mint', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 228, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_chives_3a3703d81a06d27f', 1, 'Chives', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 229, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_green_onions_5d5159367d7b9d46', 1, 'Green onions', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 230, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_oregano_35f9eed7ca9b76db', 1, 'Oregano', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 231, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_tarragon_0fe403235aefa539', 1, 'Tarragon', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 232, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_lemongrass_244863c6f10b3c2c', 1, 'Lemongrass', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 233, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_broccolini_3905858208b9fb93', 1, 'Broccolini', 'Produce', 'Fresh herbs', 'bunch', 'Grocery_Inventory.xlsx', 'Inventory', 234, '🍎', array['store','misomarket','market','clover-produce-stand'], 3, 2, 12, 4, 8, 3, 0),
  ('grocery_ground_beef_80_6911c506ef5fc192', 1, 'Ground beef 80% lean', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 235, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_beef_90_9ae26e26c1c8f968', 1, 'Ground beef 90% lean', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 236, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_beef_93_b0fc3ad1a945db19', 1, 'Ground beef 93% lean', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 237, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_patties_5b583c20694ee594', 1, 'Beef patties', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 238, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_brisket_c678ebfb1d2cb3f6', 1, 'Beef brisket', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 239, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_short_rib_29eae052726f84dc', 1, 'Beef short ribs', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 240, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_stew_meat_c31d9a3d5dcc02c4', 1, 'Beef stew meat', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 241, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chuck_roast_05d13fc79dcbcf22', 1, 'Chuck roast', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 242, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_top_round_roas_c86e81e4f71fbdb6', 1, 'Top round roast', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 243, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_tenderloi_79083fef31e8ea7b', 1, 'Beef tenderloin', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 244, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ribeye_steak_f20d1128e831ded6', 1, 'Ribeye steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 245, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_strip_steak_821cad3c75dc2c3e', 1, 'Strip steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 246, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_flank_steak_3b336e808207f5a5', 1, 'Flank steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 247, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_skirt_steak_4dcb2dbe4d5d3e3e', 1, 'Skirt steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 248, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_sirloin_steak_220216e177f9e296', 1, 'Sirloin steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 249, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_filet_mignon_1487fdb3c3b3f2a6', 1, 'Filet mignon', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 250, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_t_bone_steak_9aae6293c7e1fb06', 1, 'T-bone steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 251, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_porterhouse_st_21151df16b945dfa', 1, 'Porterhouse steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 252, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_flat_iron_stea_9d5269cf46d5bb21', 1, 'Flat iron steak', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 253, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_shank_b4d1bc47df81e01d', 1, 'Beef shank', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 254, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_oxtail_61b96c0e3549e059', 1, 'Oxtail', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 255, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_liver_7b3bb0f9279b610e', 1, 'Beef liver', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 256, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_bones_5db751c7ae1b0e24', 1, 'Beef bones', 'Meat & poultry', 'Beef', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 257, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_pork_0ce0edbba3d1610e', 1, 'Ground pork', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 258, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pork_loin_05acdeda0f4e1c09', 1, 'Pork loin', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 259, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pork_tenderloi_12d773a25cad5902', 1, 'Pork tenderloin', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 260, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pork_shoulder_4e40ac3205e068b0', 1, 'Pork shoulder', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 261, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pork_belly_5a95bc25a81dd1da', 1, 'Pork belly', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 262, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pork_chops_2cd4763566becdf7', 1, 'Pork chops', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 263, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_baby_back_ribs_5d72aa7b789446c3', 1, 'Baby back ribs', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 264, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_spare_ribs_2c49be3317633043', 1, 'Spare ribs', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 265, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_country_style_f3c2bc3a39bb67d8', 1, 'Country-style ribs', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 266, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ham_steak_98428eae54cbf76a', 1, 'Ham steak', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 267, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_spiral_ham_f443b08b7d9bd704', 1, 'Spiral ham', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 268, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_smoked_ham_hoc_d61a0bda490ab6c0', 1, 'Smoked ham hocks', 'Meat & poultry', 'Pork', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 269, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_whole_chicken_b893175946fd4adb', 1, 'Whole chicken', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 270, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_breast_08504de5cd8b277c', 1, 'Chicken breasts', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 271, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_thighs_3193abf5988ca88d', 1, 'Chicken thighs', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 272, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_wings_eb986b7451906601', 1, 'Chicken wings', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 273, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_drumst_18ead6b23b88f8f8', 1, 'Chicken drumsticks', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 274, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_tender_af37db108d503e98', 1, 'Chicken tenders', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 275, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_chicken_09621d6408d426f6', 1, 'Ground chicken', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 276, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_leg_qu_e8a445aa73aed49b', 1, 'Chicken leg quarters', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 277, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_livers_5f4d6dc5047bf0a6', 1, 'Chicken livers', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 278, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_cutlet_c77d27fd67af7f09', 1, 'Chicken cutlets', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 279, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_boneless_chick_1fb90213c3688217', 1, 'Boneless chicken thighs', 'Meat & poultry', 'Chicken', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 280, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_whole_turkey_896eec7b56636a4f', 1, 'Whole turkey', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 281, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_turkey_breast_92357e71d9a7461d', 1, 'Turkey breast', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 282, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_turkey_3f9e5b4fe46dcac3', 1, 'Ground turkey', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 283, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_turkey_legs_a7e5d84369ad16aa', 1, 'Turkey legs', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 284, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_turkey_cutlets_2bd8361203cb8a59', 1, 'Turkey cutlets', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 285, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_whole_duck_30fb71eec3448cfe', 1, 'Whole duck', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 286, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_duck_breast_963aeaebde8c5132', 1, 'Duck breast', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 287, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_cornish_hen_72f1f800c26acf15', 1, 'Cornish hen', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 288, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_quail_e6478c613813e61f', 1, 'Quail', 'Meat & poultry', 'Other poultry', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 289, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_lamb_chops_939e1112a1af1dbd', 1, 'Lamb chops', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 290, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_lamb_29c3b8e07d2d6e6f', 1, 'Ground lamb', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 291, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_leg_of_lamb_62aaf443384a7a0b', 1, 'Leg of lamb', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 292, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_rack_of_lamb_92aba59461c1126a', 1, 'Rack of lamb', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 293, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_lamb_shanks_3ed755cd96ec1bab', 1, 'Lamb shanks', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 294, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_veal_cutlets_7ef78d89be847833', 1, 'Veal cutlets', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 295, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_veal_5506d208a3e32d3d', 1, 'Ground veal', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 296, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_ground_bison_8425034f2f486ea5', 1, 'Ground bison', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 297, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_goat_stew_meat_cccfd483a105e1f2', 1, 'Goat stew meat', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 298, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_venison_steak_5927c701ff6809e4', 1, 'Venison steak', 'Meat & poultry', 'Specialty meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 299, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_thick_cut_baco_583442be084c5e4d', 1, 'Thick-cut bacon', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 300, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_center_cut_bac_f78235d4c9420f3c', 1, 'Center-cut bacon', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 301, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_turkey_bacon_1e0585a780f8c0cd', 1, 'Turkey bacon', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 302, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_canadian_bacon_82db641c3884909b', 1, 'Canadian bacon', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 303, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_pancetta_8b485c8a038eb837', 1, 'Pancetta', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 304, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_beef_hot_dogs_8bf5ea4c9795c8d3', 1, 'Beef hot dogs', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 305, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_turkey_franks_92ed01f5cfb17960', 1, 'Turkey franks', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 306, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_bratwurst_f83001b2a7d87dd1', 1, 'Bratwurst', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 307, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_kielbasa_dfc6a1e9ef730f1b', 1, 'Kielbasa', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 308, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_andouille_saus_e38cf48a43342c98', 1, 'Andouille sausage', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 309, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chicken_sausag_e899cf58cbccbf6b', 1, 'Chicken sausage', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 310, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_sweet_italian_25b7c4c6945a0263', 1, 'Sweet Italian sausage', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 311, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_hot_italian_sa_41c3a928a152a3ba', 1, 'Hot Italian sausage', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 312, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_chorizo_843b36b1ff230eed', 1, 'Chorizo', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 313, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_breakfast_saus_6992f0fe6f4a0028', 1, 'Breakfast sausage links', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 314, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_sausage_pattie_c4488895af31aed2', 1, 'Sausage patties', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 315, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_smoked_sausage_06af9e1a6d30fabf', 1, 'Smoked sausage', 'Meat & poultry', 'Sausage & bacon', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 316, '🥩', array['store','misomarket'], 10, 6, 6, 2, 14, 3, 0),
  ('grocery_atlantic_salmo_c9bdfce8e788d090', 1, 'Atlantic salmon', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 317, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_sockeye_salmon_7c2270a9818e89cf', 1, 'Sockeye salmon', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 318, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_coho_salmon_2be642621b858fb9', 1, 'Coho salmon', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 319, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_tuna_steak_f48d328a3d75a2a7', 1, 'Tuna steak', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 320, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_cod_192dce865056e5aa', 1, 'Cod', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 321, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_haddock_400fc6b3f365494f', 1, 'Haddock', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 322, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_pollock_85e9172f176a86f2', 1, 'Pollock', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 323, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_halibut_7281d614f16ea1c5', 1, 'Halibut', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 324, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_flounder_35c2ba58404fa739', 1, 'Flounder', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 325, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_sole_cf44bdd935bd2f3a', 1, 'Sole', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 326, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_catfish_c3b0006b32f7bbe8', 1, 'Catfish', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 327, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_tilapia_1260cc4fc578a750', 1, 'Tilapia', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 328, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_rainbow_trout_3ab1718e3bef9e13', 1, 'Rainbow trout', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 329, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_red_snapper_6101286969a0ad9f', 1, 'Red snapper', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 330, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_sea_bass_6399b467203b9277', 1, 'Sea bass', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 331, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_mahi_mahi_1577632ae9e7ec71', 1, 'Mahi-mahi', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 332, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_swordfish_5976ae828f9dc1d6', 1, 'Swordfish', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 333, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_mackerel_73d840249dba94aa', 1, 'Mackerel', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 334, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_whole_sardines_3076c4632c536561', 1, 'Whole sardines', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 335, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_branzino_920e2b7bce975ba6', 1, 'Branzino', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 336, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_grouper_5220d4163c10fee6', 1, 'Grouper', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 337, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_arctic_char_008491f31a462e34', 1, 'Arctic char', 'Seafood', 'Fish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 338, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_raw_shrimp_ba068dfa49edbe25', 1, 'Raw shrimp', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 339, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_cooked_shrimp_26facff8528cab22', 1, 'Cooked shrimp', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 340, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_sea_scallops_e2fc83f9e9295022', 1, 'Sea scallops', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 341, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_bay_scallops_80ea620fc6b031e5', 1, 'Bay scallops', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 342, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_lobster_tails_20a78824d5e3f614', 1, 'Lobster tails', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 343, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_snow_crab_legs_fab8d0f1a58c39a4', 1, 'Snow crab legs', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 344, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_king_crab_legs_505e30d569b426e1', 1, 'King crab legs', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 345, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_blue_crab_82388450bea8fd0d', 1, 'Blue crab', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 346, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_oysters_9e1dd6703e00b4a0', 1, 'Oysters', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 347, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_clams_81ebc0c11de5fa6e', 1, 'Clams', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 348, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_mussels_5e6543496d989cee', 1, 'Mussels', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 349, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_crawfish_21c6a3dd092ccb79', 1, 'Crawfish', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 350, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_squid_0d620d8d24d435fd', 1, 'Squid', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 351, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_octopus_7509579e3652f7d5', 1, 'Octopus', 'Seafood', 'Shellfish', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 352, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_smoked_salmon_b706d8f17edb73a7', 1, 'Smoked salmon', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 353, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_smoked_trout_56dd514b139e3791', 1, 'Smoked trout', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 354, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_imitation_crab_17030ff85a772810', 1, 'Imitation crab', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 355, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_lump_crabmeat_0c25bf4bb17d2d62', 1, 'Lump crabmeat', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 356, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_crab_cakes_dfb249f645f21940', 1, 'Crab cakes', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 357, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_shrimp_cocktai_cfa61669e6873b9b', 1, 'Shrimp cocktail', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 358, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_seafood_salad_ff5f11906eb0d853', 1, 'Seafood salad', 'Seafood', 'Prepared seafood', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 359, '🐟', array['store','misomarket'], 12, 8, 6, 2, 14, 3, 0),
  ('grocery_whole_milk_de3edaf8d24d1974', 1, 'Whole milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 360, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_2_milk_04e7cc291e22f4e8', 1, '2% milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 361, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_1_milk_0ec261b103e2ad51', 1, '1% milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 362, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_skim_milk_e6a4d423efa74de2', 1, 'Skim milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 363, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_lactose_free_w_da318ba9ef770e92', 1, 'Lactose-free whole milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 364, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_lactose_free_2_d5651f2e0f62e61d', 1, 'Lactose-free 2% milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 365, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_chocolate_milk_ddfd967eb22f9b14', 1, 'Chocolate milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 366, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_strawberry_mil_872ebe4bddff0e69', 1, 'Strawberry milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 367, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_ultra_filtered_d10a56d0f2b7e795', 1, 'Ultra-filtered milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 368, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_goat_milk_43609d3322ecfb5e', 1, 'Goat milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 369, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_a2_whole_milk_60f77cdf15d5f893', 1, 'A2 whole milk', 'Dairy & eggs', 'Milk', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 370, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_heavy_cream_8b5257b4761a5fce', 1, 'Heavy cream', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 371, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_half_and_half_b0a8e0a00a464bb0', 1, 'Half-and-half', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 372, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_light_cream_5daa0b7bc262dee6', 1, 'Light cream', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 373, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_buttermilk_51c32d381ccb1153', 1, 'Buttermilk', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 374, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_eggnog_c3675935a5c8cfcf', 1, 'Eggnog', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 375, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_vanilla_coffee_fde91a1d19e3a6a1', 1, 'Vanilla coffee creamer', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 376, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_hazelnut_coffe_b3db5d5854f9db44', 1, 'Hazelnut coffee creamer', 'Dairy & eggs', 'Cream', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 377, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_large_white_eg_49cd701d17ecabfd', 1, 'Large white eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 378, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_large_brown_eg_960b3ae0f20221fa', 1, 'Large brown eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 379, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_extra_large_eg_c9b98c3a602bd45f', 1, 'Extra-large eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 380, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_pasture_raised_34891442432db2a9', 1, 'Pasture-raised eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 381, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_organic_eggs_c59a5f95834c181f', 1, 'Organic eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 382, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_quail_eggs_b8f063be1ecf804b', 1, 'Quail eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 383, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_liquid_egg_whi_86672a26724a31c4', 1, 'Liquid egg whites', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 384, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_liquid_whole_e_2a577d7428b54068', 1, 'Liquid whole eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 385, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_hard_boiled_eg_ad9b38da8c8d686d', 1, 'Hard-boiled eggs', 'Dairy & eggs', 'Eggs', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 386, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_salted_butter_df58adb128a0f8db', 1, 'Salted butter', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 387, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_unsalted_butte_fc1582b5fd593243', 1, 'Unsalted butter', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 388, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_cultured_butte_1ccffa6add47fb40', 1, 'Cultured butter', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 389, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_whipped_butter_0e6550a4d0ba6830', 1, 'Whipped butter', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 390, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_spreadable_but_4382c01135597757', 1, 'Spreadable butter', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 391, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_margarine_32c82d5c27383eb1', 1, 'Margarine', 'Dairy & eggs', 'Butter', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 392, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_sour_cream_b7d4f04775626a36', 1, 'Sour cream', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 393, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_light_sour_cre_4d3e7f720c41bc36', 1, 'Light sour cream', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 394, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_creme_fraiche_359a053620a53dd3', 1, 'Crème fraîche', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 395, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_whole_milk_cot_3cb2eddd4968e7e4', 1, 'Whole milk cottage cheese', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 396, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_low_fat_cottag_0cdfbab00f1b91b9', 1, 'Low-fat cottage cheese', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 397, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_plain_skyr_51ec4334c028d76b', 1, 'Plain skyr', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 398, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_plain_kefir_ab38df38de48662b', 1, 'Plain kefir', 'Dairy & eggs', 'Cultured dairy', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 399, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_plain_yogurt_9281e20908ad7f04', 1, 'Plain yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 400, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_plain_greek_yo_577c5a179c26af70', 1, 'Plain Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 401, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_vanilla_yogurt_c5cd616e03fdbc31', 1, 'Vanilla yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 402, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_vanilla_greek_d7549d04bd84c1cc', 1, 'Vanilla Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 403, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_strawberry_yog_f429836589b2bb02', 1, 'Strawberry yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 404, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_strawberry_gre_02eb9b4d4a9b9270', 1, 'Strawberry Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 405, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_peach_yogurt_a63e17adb6227709', 1, 'Peach yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 406, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_peach_greek_yo_2856846af402bb40', 1, 'Peach Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 407, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_blueberry_yogu_f326c0a5a99636d4', 1, 'Blueberry yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 408, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_blueberry_gree_cd7839bbc145c991', 1, 'Blueberry Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 409, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_raspberry_yogu_a4370c7a1a882694', 1, 'Raspberry yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 410, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_raspberry_gree_ea323b73354b32ce', 1, 'Raspberry Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 411, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_cherry_yogurt_eed1c3847f6ecf86', 1, 'Cherry yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 412, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_cherry_greek_y_583c0524cde4902a', 1, 'Cherry Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 413, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_lemon_yogurt_159f7c65e75d4308', 1, 'Lemon yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 414, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_lemon_greek_yo_41f42b13acc8bbb3', 1, 'Lemon Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 415, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_honey_yogurt_a4e2a56d7d12b6ed', 1, 'Honey yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 416, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_honey_greek_yo_f0d438a95d3d1744', 1, 'Honey Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 417, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mixed_berry_yo_770d7de88404da03', 1, 'Mixed berry yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 418, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mixed_berry_gr_68b741108b49803e', 1, 'Mixed berry Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 419, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_key_lime_yogur_0fef620cb32b5613', 1, 'Key lime yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 420, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_key_lime_greek_f41d3841eee371ec', 1, 'Key lime Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 421, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_banana_yogurt_ccaa457d82cf16ef', 1, 'Banana yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 422, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_banana_greek_y_0db11d002d619fa2', 1, 'Banana Greek yogurt', 'Dairy & eggs', 'Yogurt', 'cup', 'Grocery_Inventory.xlsx', 'Inventory', 423, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mild_cheddar_fe82fe14c5546d6d', 1, 'Mild cheddar', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 424, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_sharp_cheddar_96bc1baf97f685c9', 1, 'Sharp cheddar', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 425, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_extra_sharp_ch_2fcf7007ac6cb6c1', 1, 'Extra-sharp cheddar', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 426, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_white_cheddar_9f935963b7a93f00', 1, 'White cheddar', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 427, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mozzarella_ef5b9ae8c146549a', 1, 'Mozzarella', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 428, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_fresh_mozzarel_b4c26c417ce37449', 1, 'Fresh mozzarella', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 429, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_burrata_441847bcb86dc5d1', 1, 'Burrata', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 430, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_provolone_2f311793c53e18d0', 1, 'Provolone', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 431, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_monterey_jack_643f51de17a63e5e', 1, 'Monterey Jack', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 432, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_pepper_jack_153653587d6ca3a4', 1, 'Pepper Jack', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 433, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_colby_jack_b188a060243dc3c3', 1, 'Colby Jack', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 434, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_swiss_f459a6bf458d1fb0', 1, 'Swiss', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 435, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_gouda_a6b9ce338deb7f03', 1, 'Gouda', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 436, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_smoked_gouda_9ae61478812aa7ab', 1, 'Smoked Gouda', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 437, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_brie_fe7161d4a4e7f702', 1, 'Brie', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 438, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_camembert_2aa6aa247d6b717b', 1, 'Camembert', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 439, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_feta_9cd2f9ee90e8ed86', 1, 'Feta', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 440, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_goat_cheese_fe0a2c6975e102d1', 1, 'Goat cheese', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 441, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_blue_cheese_cb7d2cf050a9abf4', 1, 'Blue cheese', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 442, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_gorgonzola_1bf613ae4f3ef989', 1, 'Gorgonzola', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 443, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_parmesan_279a14b8eee8ed4b', 1, 'Parmesan', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 444, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_pecorino_roman_b17d269bdd83ddc7', 1, 'Pecorino Romano', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 445, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_asiago_4f65a9bfd43639a5', 1, 'Asiago', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 446, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_manchego_9d42438ce9c2f7b0', 1, 'Manchego', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 447, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_havarti_91bdb5473c4fcc05', 1, 'Havarti', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 448, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_muenster_4c7bfe609e285d7f', 1, 'Muenster', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 449, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_gruyere_801bc2fa64c936ef', 1, 'Gruyère', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 450, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_fontina_2da432f2482e7dbc', 1, 'Fontina', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 451, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_american_chees_87733e6331195fde', 1, 'American cheese slices', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 452, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_string_cheese_5f9adbf385f87525', 1, 'String cheese', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 453, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_paneer_9537a8069c50ef26', 1, 'Paneer', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 454, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_halloumi_4429fb5e8ef7b1a6', 1, 'Halloumi', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 455, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_queso_fresco_df209366b46fbec1', 1, 'Queso fresco', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 456, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_cotija_17eeda757693e85b', 1, 'Cotija', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 457, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_ricotta_78d58fe70037be82', 1, 'Ricotta', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 458, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mascarpone_be1d603112b73588', 1, 'Mascarpone', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 459, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_plain_cream_ch_ebe3f66917b763ee', 1, 'Plain cream cheese', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 460, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_chive_cream_ch_f803680b52994528', 1, 'Chive cream cheese', 'Dairy & eggs', 'Cheese', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 461, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_cheddar_shredd_926c9275c047bd2b', 1, 'Cheddar shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 462, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mozzarella_shr_8b9798fe90c2daae', 1, 'Mozzarella shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 463, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_italian_blend_e8f9f027f60f1f0b', 1, 'Italian blend shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 464, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_mexican_blend_c7bc959b2d866bc2', 1, 'Mexican blend shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 465, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_parmesan_shred_4df7a3ca1ca670dc', 1, 'Parmesan shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 466, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_colby_jack_shr_8f8200165ffeef5d', 1, 'Colby Jack shredded cheese', 'Dairy & eggs', 'Shredded cheese', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 467, '🥛', array['store','misomarket'], 5, 3, 10, 3, 8, 3, 0),
  ('grocery_almond_milk_be_e484a0280b144146', 1, 'Almond milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 468, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_almond_unsweet_06580aa40661c64d', 1, 'Almond unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 469, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_oat_milk_bever_3c5461ac24ef34f4', 1, 'Oat milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 470, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_oat_unsweetene_99cba1af045a837e', 1, 'Oat unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 471, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_soy_milk_bever_f84881ebbfb014cc', 1, 'Soy milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 472, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_soy_unsweetene_d05d089c759d86e8', 1, 'Soy unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 473, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_cashew_milk_be_47c75e9d238c14b5', 1, 'Cashew milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 474, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_cashew_unsweet_ba76f12a3d445a8f', 1, 'Cashew unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 475, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_rice_milk_beve_569c175a47d5f0dc', 1, 'Rice milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 476, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_rice_unsweeten_82bb4510b6e93af5', 1, 'Rice unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 477, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_pea_milk_bever_16b1b69d43ee13c0', 1, 'Pea milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 478, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_pea_unsweetene_19f6364bc8063dda', 1, 'Pea unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 479, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_hemp_milk_beve_2da9577bcfd8b1b1', 1, 'Hemp milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 480, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_hemp_unsweeten_4d25cde9935c2c54', 1, 'Hemp unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 481, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_coconut_milk_b_97216b8934b97488', 1, 'Coconut milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 482, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_coconut_unswee_62686b6c09b5d42d', 1, 'Coconut unsweetened milk beverage', 'Plant-based foods', 'Milk alternatives', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 483, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_plant_based_bu_fdbb608bd1f528cd', 1, 'Plant-based butter', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 484, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_vegan_cheddar_caa729b97565d93a', 1, 'Vegan cheddar slices', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 485, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_vegan_mozzarel_db6e2ee1e11a696d', 1, 'Vegan mozzarella shreds', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 486, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_dairy_free_cre_7e2d6143232866f7', 1, 'Dairy-free cream cheese', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 487, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_oat_creamer_5f3d0f961c513749', 1, 'Oat creamer', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 488, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_soy_yogurt_1f9b648ee8970a39', 1, 'Soy yogurt', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 489, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_coconut_yogurt_e241d5680f86b86a', 1, 'Coconut yogurt', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 490, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_almond_yogurt_1e95d9734b4fe64b', 1, 'Almond yogurt', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 491, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_plant_based_eg_71071b05cec768ba', 1, 'Plant-based egg substitute', 'Plant-based foods', 'Alternatives', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 492, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_silken_tofu_a54a7c9bca0a8320', 1, 'Silken tofu', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 493, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_soft_tofu_d4cd99a39464f7e5', 1, 'Soft tofu', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 494, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_firm_tofu_2487675894c979f5', 1, 'Firm tofu', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 495, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_extra_firm_tof_6c21324cd66c513a', 1, 'Extra-firm tofu', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 496, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_smoked_tofu_424b59765ee60b12', 1, 'Smoked tofu', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 497, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_tempeh_546033a44738153e', 1, 'Tempeh', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 498, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_seitan_f43ed769f4cff708', 1, 'Seitan', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 499, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_plant_based_bu_3a46b7ef2144896a', 1, 'Plant-based burgers', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 500, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_plant_based_gr_03ce308545922ff6', 1, 'Plant-based ground meat', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 501, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_vegan_sausages_b4393884b736c41c', 1, 'Vegan sausages', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 502, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_meatless_nugge_4fe4933e46c71f0b', 1, 'Meatless nuggets', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 503, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_black_bean_bur_cf3bf6042c5f5f39', 1, 'Black bean burgers', 'Plant-based foods', 'Protein', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 504, '🌱', array['store','misomarket'], 6, 4, 8, 3, 10, 4, 0),
  ('grocery_white_sandwich_704d6dec420e0578', 1, 'White sandwich bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 505, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_whole_wheat_br_aa8ba21286a437c5', 1, 'Whole wheat bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 506, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_multigrain_bre_48f61c484f906ccc', 1, 'Multigrain bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 507, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_sourdough_brea_467cfb2739a65af9', 1, 'Sourdough bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 508, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_rye_bread_c4f6fe52b5992ae2', 1, 'Rye bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 509, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_pumpernickel_b_f16ad98a5f254e1b', 1, 'Pumpernickel bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 510, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_brioche_bread_096458584a754bab', 1, 'Brioche bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 511, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_italian_bread_49dd236105e1384a', 1, 'Italian bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 512, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_french_bread_d4576277ed004478', 1, 'French bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 513, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cinnamon_raisi_a498d182888bdf15', 1, 'Cinnamon raisin bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 514, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_potato_bread_d3d976012691f8b1', 1, 'Potato bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 515, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_gluten_free_wh_a9e46e35ce8905a8', 1, 'Gluten-free white bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 516, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_gluten_free_mu_2c262b0c1b349035', 1, 'Gluten-free multigrain bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 517, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_sprouted_grain_1634dd3d89684a84', 1, 'Sprouted grain bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 518, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_oat_bread_9b573c58c8d4a321', 1, 'Oat bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 519, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_challah_bread_de553eba032a84d5', 1, 'Challah bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 520, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_banana_bread_e6cfafba9fec8f62', 1, 'Banana bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 521, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_zucchini_bread_01ac4419480ca56d', 1, 'Zucchini bread', 'Bakery', 'Bread', 'loaf', 'Grocery_Inventory.xlsx', 'Inventory', 522, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_hamburger_buns_8e2326b0bade8eb6', 1, 'Hamburger buns', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 523, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_hot_dog_buns_ed891a15062858de', 1, 'Hot dog buns', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 524, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_brioche_buns_868aaed8b7107152', 1, 'Brioche buns', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 525, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_slider_buns_ffdd30fe840f20cd', 1, 'Slider buns', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 526, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_dinner_rolls_5fb4e70f40f92b5f', 1, 'Dinner rolls', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 527, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_ciabatta_rolls_a96cf6ae75e78327', 1, 'Ciabatta rolls', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 528, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_hoagie_rolls_4212050432f1a1b4', 1, 'Hoagie rolls', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 529, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_kaiser_rolls_b0cf510d5aa17539', 1, 'Kaiser rolls', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 530, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_hawaiian_rolls_3badf70f0319d1c6', 1, 'Hawaiian rolls', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 531, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_english_muffin_8a6f801285cbc5c8', 1, 'English muffins', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 532, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_pita_bread_f6022bc6700acd7b', 1, 'Pita bread', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 533, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_naan_9bf4192204bf009c', 1, 'Naan', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 534, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_lavash_ac4478af09b4fd42', 1, 'Lavash', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 535, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_flour_tortilla_698c569a5daf9d04', 1, 'Flour tortillas', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 536, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_corn_tortillas_d93326a6b8e0c35e', 1, 'Corn tortillas', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 537, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_whole_wheat_to_b78724ddce253728', 1, 'Whole wheat tortillas', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 538, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_spinach_wraps_c0d6287264c25230', 1, 'Spinach wraps', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 539, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_tostada_shells_ca57fe1ffb490908', 1, 'Tostada shells', 'Bakery', 'Rolls & wraps', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 540, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_plain_bagels_aa9775776f0d6cd0', 1, 'Plain bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 541, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_everything_bag_1583e9ea712fa378', 1, 'Everything bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 542, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_sesame_bagels_cee318168c48ec90', 1, 'Sesame bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 543, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_onion_bagels_ae992e92d34a78d0', 1, 'Onion bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 544, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_blueberry_bage_e686ba46f1ec0504', 1, 'Blueberry bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 545, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cinnamon_raisi_ddf3198b3e28c663', 1, 'Cinnamon raisin bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 546, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_whole_wheat_ba_087d1bf5577350b9', 1, 'Whole wheat bagels', 'Bakery', 'Bagels', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 547, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_baguette_c21c7b27fd4c768d', 1, 'Baguette', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 548, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_focaccia_007accf60f9bdefe', 1, 'Focaccia', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 549, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_butter_croissa_71dc198c13a8304f', 1, 'Butter croissant', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 550, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_chocolate_croi_83099acbce9b2881', 1, 'Chocolate croissant', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 551, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_almond_croissa_cbd03ce969aa0aea', 1, 'Almond croissant', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 552, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cheese_danish_4a5f205f807b9a9e', 1, 'Cheese Danish', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 553, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cinnamon_roll_0cf8237d62c8833e', 1, 'Cinnamon roll', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 554, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_apple_turnover_cf45103908ca5692', 1, 'Apple turnover', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 555, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_blueberry_muff_7b6c1353c00741ce', 1, 'Blueberry muffin', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 556, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_bran_muffin_bc72f50ef2dc9914', 1, 'Bran muffin', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 557, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_chocolate_chip_e0680ee8a3eadf14', 1, 'Chocolate chip muffin', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 558, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_corn_muffin_8958784c917933cd', 1, 'Corn muffin', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 559, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_blueberry_scon_e21da236e36541f6', 1, 'Blueberry scone', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 560, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_glazed_doughnu_2ae18f8f5979c850', 1, 'Glazed doughnut', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 561, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_jelly_doughnut_85b6c918ebe30995', 1, 'Jelly doughnut', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 562, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_chocolate_doug_4fb5ff8d64ad1ac1', 1, 'Chocolate doughnut', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 563, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_eclair_5da85942273c9ae8', 1, 'Éclair', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 564, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cannoli_8f3b41c5493c4e29', 1, 'Cannoli', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 565, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_brownie_319fad0e142ecac1', 1, 'Brownie', 'Bakery', 'Pastries', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 566, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_apple_pie_d5c861c6512e99fa', 1, 'Apple pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 567, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cherry_pie_2c84bd14194e1954', 1, 'Cherry pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 568, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_pumpkin_pie_7f8b8082f327fd0e', 1, 'Pumpkin pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 569, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_pecan_pie_ede49a83bfc5732f', 1, 'Pecan pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 570, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_key_lime_pie_f0d22579aaa03e41', 1, 'Key lime pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 571, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_peach_pie_e6daf3162f727ec7', 1, 'Peach pie', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 572, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_cheesecake_223e02132dcd811f', 1, 'Cheesecake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 573, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_chocolate_cake_0ac9524c415c5963', 1, 'Chocolate cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 574, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_vanilla_cake_b3cfc33c40703b23', 1, 'Vanilla cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 575, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_carrot_cake_7238ee08b15243d8', 1, 'Carrot cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 576, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_red_velvet_cak_10518f4f96100845', 1, 'Red velvet cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 577, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_pound_cake_7f567143bcd874de', 1, 'Pound cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 578, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_angel_food_cak_0701af0c1949bf30', 1, 'Angel food cake', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 579, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_tiramisu_2181f9cf267f1206', 1, 'Tiramisu', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 580, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_fruit_tart_19067724bc617cd1', 1, 'Fruit tart', 'Bakery', 'Desserts', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 581, '🍞', array['store','misomarket'], 4, 3, 10, 3, 8, 5, 0),
  ('grocery_oven_roasted_t_76a949da5f0b50f7', 1, 'Oven-roasted turkey', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 582, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_smoked_turkey_dfa42022afb4c8e6', 1, 'Smoked turkey', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 583, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_honey_ham_bdb677de869e1233', 1, 'Honey ham', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 584, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_black_forest_h_3a8edad2f2c2a499', 1, 'Black Forest ham', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 585, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_roast_beef_046365b0ed93b9b9', 1, 'Roast beef', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 586, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pastrami_3d103b66c6e85876', 1, 'Pastrami', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 587, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_corned_beef_3d7105901840a91d', 1, 'Corned beef', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 588, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_genoa_salami_3912c56b7f448751', 1, 'Genoa salami', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 589, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_hard_salami_edc371e3d4b0ce9e', 1, 'Hard salami', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 590, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pepperoni_1bb479435e6860b5', 1, 'Pepperoni', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 591, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_prosciutto_ba8b393eef623bf8', 1, 'Prosciutto', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 592, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_mortadella_45ded42c6d777e68', 1, 'Mortadella', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 593, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_bologna_0361bef658355e0c', 1, 'Bologna', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 594, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_sliced_chicken_ef77b13327780c3a', 1, 'Sliced chicken breast', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 595, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_capicola_a79d2fc18527a7a6', 1, 'Capicola', 'Deli & meals', 'Sliced meats', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 596, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_potato_salad_eff149a178fb64ae', 1, 'Potato salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 597, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_macaroni_salad_7876012af67583ec', 1, 'Macaroni salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 598, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_chicken_salad_1222188c717a8fc5', 1, 'Chicken salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 599, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_tuna_salad_6c4a7777f5b32065', 1, 'Tuna salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 600, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_egg_salad_c19f602343f9a2a9', 1, 'Egg salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 601, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_coleslaw_e99da14f68e60a3d', 1, 'Coleslaw', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 602, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pasta_salad_7a839e240d6b9af7', 1, 'Pasta salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 603, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_tabbouleh_367c11b8cf7db3a3', 1, 'Tabbouleh', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 604, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_greek_salad_933829c8b27eca50', 1, 'Greek salad', 'Deli & meals', 'Deli salads', 'lb', 'Grocery_Inventory.xlsx', 'Inventory', 605, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_classic_hummus_16af3cbb19233e9a', 1, 'Classic hummus', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 606, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_roasted_red_pe_cb7ba313b91d89b6', 1, 'Roasted red pepper hummus', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 607, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_garlic_hummus_b0a719454e4846d4', 1, 'Garlic hummus', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 608, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_guacamole_b47adfb1f5c7def1', 1, 'Guacamole', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 609, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pico_de_gallo_0197ca17a7e4f4fb', 1, 'Pico de gallo', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 610, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_tzatziki_ebb8823adea49c2e', 1, 'Tzatziki', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 611, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_spinach_artich_fc4444f1fc3f41ee', 1, 'Spinach artichoke dip', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 612, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_french_onion_d_7b0c1a177bae8bad', 1, 'French onion dip', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 613, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_baba_ganoush_6d966e92c888c0f1', 1, 'Baba ganoush', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 614, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pimento_cheese_f82b4205494937a7', 1, 'Pimento cheese', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 615, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_queso_dip_554a3b74f8f2c35a', 1, 'Queso dip', 'Deli & meals', 'Dips', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 616, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_rotisserie_chi_83fd8598cb79c2e7', 1, 'Rotisserie chicken', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 617, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_fried_chicken_d9cdafffd5b57c15', 1, 'Fried chicken meal', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 618, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_chicken_caesar_7a31cb6feeed7a6f', 1, 'Chicken Caesar wrap', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 619, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_turkey_sandwic_6274c0290b884fd3', 1, 'Turkey sandwich', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 620, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_italian_sub_c8f401fb62d16a9e', 1, 'Italian sub', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 621, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_california_rol_7422dec6afa5a313', 1, 'California roll', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 622, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_spicy_tuna_rol_d12de1605bb86e46', 1, 'Spicy tuna roll', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 623, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_salmon_avocado_ec5ff51a3e48e604', 1, 'Salmon avocado roll', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 624, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_vegetable_sush_c1c5fbbadd5ec616', 1, 'Vegetable sushi', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 625, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_chicken_burrit_32039c8c5581558e', 1, 'Chicken burrito', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 626, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_chicken_pot_pi_a3145912368d28b3', 1, 'Chicken pot pie', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 627, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_beef_lasagna_6caa5ff64e6096e3', 1, 'Beef lasagna', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 628, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_meatloaf_dinne_fe025d3d13d68268', 1, 'Meatloaf dinner', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 629, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_mac_and_cheese_ea7bfe9072ccabf2', 1, 'Mac and cheese bowl', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 630, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_mashed_potatoe_644607a38e25d81a', 1, 'Mashed potatoes', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 631, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_roasted_vegeta_9a0bdb8a87c72dd7', 1, 'Roasted vegetables', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 632, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_stuffed_pepper_a0ba7cab5c4919c5', 1, 'Stuffed peppers', 'Deli & meals', 'Ready meals', 'each', 'Grocery_Inventory.xlsx', 'Inventory', 633, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_cheese_ravioli_95f8c4a3caeaf70b', 1, 'Cheese ravioli', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 634, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_spinach_raviol_8e302981b951f4d6', 1, 'Spinach ravioli', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 635, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_mushroom_ravio_ae2a644b28a2570a', 1, 'Mushroom ravioli', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 636, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_cheese_tortell_1b7b745089298a58', 1, 'Cheese tortellini', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 637, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_fresh_fettucci_35d7f0bcf27a240c', 1, 'Fresh fettuccine', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 638, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_potato_gnocchi_70d718f09a8b6218', 1, 'Potato gnocchi', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 639, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_pizza_dough_77220264b4723b2d', 1, 'Pizza dough', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 640, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_crescent_roll_c52841282d8c0722', 1, 'Crescent roll dough', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 641, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_biscuit_dough_dc22dd6c19dff653', 1, 'Biscuit dough', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 642, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_cookie_dough_fa507eb0f8cb581c', 1, 'Cookie dough', 'Deli & meals', 'Chilled pasta', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 643, '🥪', array['store','misomarket'], 8, 5, 8, 3, 16, 5, 0),
  ('grocery_peas_8e7b369e245e3dcb', 1, 'Peas', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 644, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_corn_aad895231cea2a85', 1, 'Corn', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 645, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_green_beans_828928daa9bf5fd6', 1, 'Green beans', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 646, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_broccoli_6665dfe156aae816', 1, 'Broccoli', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 647, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cauliflower_7add9993f1c97deb', 1, 'Cauliflower', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 648, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_spinach_fba27518fc290a22', 1, 'Spinach', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 649, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_carrots_bec95714d650b489', 1, 'Carrots', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 650, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_edamame_6619e90d0b5e2820', 1, 'Edamame', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 651, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_brussels_sprou_dbcf53567731a455', 1, 'Brussels sprouts', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 652, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_okra_eacbec7eb86b59f5', 1, 'Okra', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 653, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_lima_beans_4d8e08ed0b1dd753', 1, 'Lima beans', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 654, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mixed_vegetabl_e13344022a6589f6', 1, 'Mixed vegetables', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 655, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_stir_fry_veget_1634ba81544f97d8', 1, 'Stir-fry vegetables', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 656, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_peas_and_carro_65262481f0d96bf3', 1, 'Peas and carrots', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 657, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_riced_cauliflo_bb1275be2974df55', 1, 'Riced cauliflower', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 658, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_butternut_squa_6d6073706990280f', 1, 'Butternut squash', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 659, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pearl_onions_54d334e1904cf487', 1, 'Pearl onions', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 660, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_artichoke_hear_6d9476f689725b57', 1, 'Artichoke hearts', 'Frozen foods', 'Vegetables', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 661, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_strawberries_95c01a82eb064126', 1, 'Strawberries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 662, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_blueberries_aae3da561d155f6e', 1, 'Blueberries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 663, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_raspberries_52cca8bf0a4ec87f', 1, 'Raspberries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 664, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_blackberries_2c0731c2efef9fc4', 1, 'Blackberries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 665, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mixed_berries_207d967db0ed0233', 1, 'Mixed berries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 666, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cherries_a959da4cdfcafaff', 1, 'Cherries', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 667, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mango_chunks_3026c8d70dd7b43c', 1, 'Mango chunks', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 668, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_peach_slices_41012bde6d2aa551', 1, 'Peach slices', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 669, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pineapple_chun_8b35c55917221358', 1, 'Pineapple chunks', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 670, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_banana_slices_c5c9c604241ea086', 1, 'Banana slices', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 671, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_dragon_fruit_54db18d3517acef6', 1, 'Dragon fruit', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 672, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_acai_puree_3555be2a67df3208', 1, 'Açaí purée', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 673, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_smoothie_mix_4dfb5a708308189b', 1, 'Smoothie mix', 'Frozen foods', 'Fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 674, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_crinkle_fries_36218e8d8139e162', 1, 'Crinkle fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 675, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_shoestring_fri_874fe172f5ce8878', 1, 'Shoestring fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 676, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_waffle_fries_f4ad9896201b8e5e', 1, 'Waffle fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 677, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_curly_fries_06ec3f528393dcb5', 1, 'Curly fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 678, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_sweet_potato_f_de607b0924180e79', 1, 'Sweet potato fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 679, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_tater_tots_638a55f3754141fc', 1, 'Tater tots', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 680, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_hash_browns_66295832c80f55df', 1, 'Hash browns', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 681, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_potato_wedges_79400978fcedeb80', 1, 'Potato wedges', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 682, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_home_fries_f727159ecc5d5ed3', 1, 'Home fries', 'Frozen foods', 'Potatoes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 683, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_nugget_474b69599af0c64b', 1, 'Chicken nuggets', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 684, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_strips_fc5767d11836bf20', 1, 'Chicken strips', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 685, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_buffalo_wings_5a4843616d9d3c3a', 1, 'Buffalo wings', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 686, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_fish_sticks_263dacb13c68e6ed', 1, 'Fish sticks', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 687, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_breaded_shrimp_4b59031f176be8ca', 1, 'Breaded shrimp', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 688, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_beef_meatballs_db01bab26525d09e', 1, 'Beef meatballs', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 689, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cheese_lasagna_8d3b1fb210d96898', 1, 'Cheese lasagna', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 690, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vegetable_lasa_4107ba471e032d0c', 1, 'Vegetable lasagna', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 691, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_alfred_586bb46b21254438', 1, 'Chicken Alfredo', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 692, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_tikka_36129c17b61dae98', 1, 'Chicken tikka masala', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 693, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_butter_chicken_bcb0ac4afd061f87', 1, 'Butter chicken', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 694, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_beef_enchilada_4b032fffe56abb78', 1, 'Beef enchiladas', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 695, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_fried_e8961308f4e33adf', 1, 'Chicken fried rice', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 696, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vegetable_frie_588aa10a2b2498af', 1, 'Vegetable fried rice', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 697, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_beef_and_brocc_f88a9f619309eeb7', 1, 'Beef and broccoli', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 698, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_orange_chicken_4143c61136778571', 1, 'Orange chicken', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 699, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_macaroni_and_c_a8e0d6052f81145d', 1, 'Macaroni and cheese', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 700, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_shepherds_pie_4561e14343430e17', 1, 'Shepherd’s pie', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 701, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_bean_burritos_8f219c0ed19a5d98', 1, 'Bean burritos', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 702, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chicken_dumpli_cc995572f892a9fe', 1, 'Chicken dumplings', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 703, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pork_dumplings_d4609612052cd718', 1, 'Pork dumplings', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 704, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vegetable_pots_3d54160e21ad16f3', 1, 'Vegetable potstickers', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 705, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pierogies_a6f1a2369f968eed', 1, 'Pierogies', 'Frozen foods', 'Entrées', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 706, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cheese_pizza_bba5975f88023902', 1, 'Cheese pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 707, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pepperoni_pizz_e7c78dc20f47ffa7', 1, 'Pepperoni pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 708, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_supreme_pizza_0456b77a850cbdd4', 1, 'Supreme pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 709, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vegetable_pizz_86535b8a70f565ad', 1, 'Vegetable pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 710, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_white_pizza_9e2ae2729c41f1c3', 1, 'White pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 711, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_meat_lovers_pi_4b39981b3c1929e4', 1, 'Meat lovers pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 712, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_margherita_piz_e0cabc0046ec9eaa', 1, 'Margherita pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 713, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_bbq_chicken_pi_afad751a04c79755', 1, 'BBQ chicken pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 714, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_hawaiian_pizza_91b4039d42ac6d3a', 1, 'Hawaiian pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 715, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_gluten_free_ch_ac190531baf52670', 1, 'Gluten-free cheese pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 716, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cauliflower_cr_c8c3bc941951311b', 1, 'Cauliflower crust pizza', 'Frozen foods', 'Pizza', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 717, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pizza_rolls_7e78b736ad734b41', 1, 'Pizza rolls', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 718, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mozzarella_sti_e9a9e4bb177a435c', 1, 'Mozzarella sticks', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 719, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_jalapeno_poppe_e4aaffc60d15ead7', 1, 'Jalapeño poppers', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 720, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_onion_rings_7f1ceeca8f0e90f9', 1, 'Onion rings', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 721, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_garlic_bread_0e8c234f48be88a4', 1, 'Garlic bread', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 722, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_texas_toast_463f588a15941a81', 1, 'Texas toast', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 723, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_spring_rolls_99c656c9a9cde2b2', 1, 'Spring rolls', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 724, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_egg_rolls_ba634339dd70869a', 1, 'Egg rolls', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 725, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_samosas_8d3ef6e5b353fa20', 1, 'Samosas', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 726, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_taquitos_91a24fdac18e0ac8', 1, 'Taquitos', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 727, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_soft_pretzels_41634c68613432a4', 1, 'Soft pretzels', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 728, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mini_quiches_a1e4df804561b52c', 1, 'Mini quiches', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 729, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_potato_skins_b149ac955caf5b62', 1, 'Potato skins', 'Frozen foods', 'Appetizers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 730, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_waffles_484008da50bbc40f', 1, 'Waffles', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 731, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_blueberry_waff_8a8151068d079b4f', 1, 'Blueberry waffles', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 732, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pancakes_b69766d8dbca71cc', 1, 'Pancakes', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 733, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_french_toast_s_daf6f39035c2ab11', 1, 'French toast sticks', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 734, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_breakfast_burr_07178d6d0d0f6f8f', 1, 'Breakfast burritos', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 735, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_sausage_biscui_d9db846d2fdda9be', 1, 'Sausage biscuits', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 736, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_egg_sandwiches_7e4cbab6edb426d2', 1, 'Egg sandwiches', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 737, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_toaster_pastri_e107635d06ae6d25', 1, 'Toaster pastries', 'Frozen foods', 'Breakfast', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 738, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vanilla_ice_cr_a6705e8c797353fc', 1, 'Vanilla ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 739, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_french_vanilla_9151a1221429af5a', 1, 'French vanilla ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 740, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chocolate_ice_d38ceb6ea154d965', 1, 'Chocolate ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 741, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_strawberry_ice_30283737b0a238ff', 1, 'Strawberry ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 742, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_neapolitan_ice_0ac8a7ff02d4ca4d', 1, 'Neapolitan ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 743, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cookies_and_cr_5922d25a0b875a9a', 1, 'Cookies and cream ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 744, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_cookie_dough_i_8ad511dc397480ec', 1, 'Cookie dough ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 745, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mint_chocolate_dc1b39472940c56b', 1, 'Mint chocolate chip ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 746, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_butter_pecan_i_55acb1586aac0f3c', 1, 'Butter pecan ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 747, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_coffee_ice_cre_e491f7791e9fd44b', 1, 'Coffee ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 748, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_rocky_road_ice_8379794d54988048', 1, 'Rocky road ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 749, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_pistachio_ice_f653cead29f6b3b6', 1, 'Pistachio ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 750, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_salted_caramel_41d5ca728a040987', 1, 'Salted caramel ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 751, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chocolate_chip_6e17e82fae989257', 1, 'Chocolate chip ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 752, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_birthday_cake_9bc2cd089da799e7', 1, 'Birthday cake ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 753, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chocolate_fudg_f8999674d6a126c1', 1, 'Chocolate fudge brownie ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 754, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_peanut_butter_6d7feb4414222cbe', 1, 'Peanut butter cup ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 755, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_black_cherry_i_a94dceebbc7401c5', 1, 'Black cherry ice cream', 'Frozen foods', 'Ice cream', 'tub', 'Grocery_Inventory.xlsx', 'Inventory', 756, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_ice_cream_sand_2f73ba5a78ea0141', 1, 'Ice cream sandwiches', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 757, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_ice_cream_cone_877b8b1a6a9179d7', 1, 'Ice cream cones', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 758, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_ice_pops_f4cfa86fba89a77e', 1, 'Ice pops', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 759, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_fudge_bars_1f15a1a88417b876', 1, 'Fudge bars', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 760, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_fruit_bars_44751683743fb344', 1, 'Fruit bars', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 761, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mochi_ice_crea_e4a742a5ed91079a', 1, 'Mochi ice cream', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 762, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_lemon_sorbet_668524d5f493733e', 1, 'Lemon sorbet', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 763, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_mango_sorbet_5a5f2b3b452ce952', 1, 'Mango sorbet', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 764, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_rainbow_sherbe_20fcf42890c10078', 1, 'Rainbow sherbet', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 765, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_vanilla_frozen_49d321e1a706d277', 1, 'Vanilla frozen yogurt', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 766, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_chocolate_gela_4748cccf5f70c29f', 1, 'Chocolate gelato', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 767, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_non_dairy_ice_84bc8775b908bf3d', 1, 'Non-dairy ice cream', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 768, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_frozen_pie_cru_116b1f7408fdac17', 1, 'Frozen pie crust', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 769, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_puff_pastry_6df87fbc76fe9ad3', 1, 'Puff pastry', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 770, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_phyllo_dough_76163b7e3ee53f30', 1, 'Phyllo dough', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 771, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_whipped_toppin_7853f7656302a3c1', 1, 'Whipped topping', 'Frozen foods', 'Desserts', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 772, '🧊', array['store','misomarket'], 7, 5, 8, 3, 10, 4, 0),
  ('grocery_long_grain_whi_005cda7a7c4f7a38', 1, 'Long-grain white rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 773, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_short_grain_wh_4a353b8845cb3ec0', 1, 'Short-grain white rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 774, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_brown_rice_ab9d9ab8dec356cb', 1, 'Brown rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 775, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_jasmine_rice_dd05b3cbd6b09c6f', 1, 'Jasmine rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 776, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_basmati_rice_ca7fe89a59c363c6', 1, 'Basmati rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 777, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_brown_basmati_f93eef99edd37746', 1, 'Brown basmati rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 778, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_arborio_rice_b2890ee332fe9692', 1, 'Arborio rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 779, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_wild_rice_4e554b0c3916b982', 1, 'Wild rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 780, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_sushi_rice_cf775a2f037c5389', 1, 'Sushi rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 781, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_black_rice_dc9ef1d3ec58cf7b', 1, 'Black rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 782, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_red_rice_f225cfc42af0da0b', 1, 'Red rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 783, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_sticky_rice_1a9134dc9cc3a558', 1, 'Sticky rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 784, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_parboiled_rice_b6aa216526af1fd1', 1, 'Parboiled rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 785, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_instant_white_1712e49cb920a0f5', 1, 'Instant white rice', 'Grains & pasta', 'Rice', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 786, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_white_quinoa_66b2abe53e5b92c7', 1, 'White quinoa', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 787, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_red_quinoa_06748b5b41df8741', 1, 'Red quinoa', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 788, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_tricolor_quino_057ea072d3a057e5', 1, 'Tricolor quinoa', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 789, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_pearl_barley_6d5a9c9ad577bc47', 1, 'Pearl barley', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 790, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_farro_1231d1fb1545bbf8', 1, 'Farro', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 791, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_bulgur_a130315915c18811', 1, 'Bulgur', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 792, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_millet_bcd8c2aab7a12a52', 1, 'Millet', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 793, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_buckwheat_cd0a125d432c2f1c', 1, 'Buckwheat', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 794, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_freekeh_2f1e538391375f6a', 1, 'Freekeh', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 795, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_amaranth_6c77220327f2bce9', 1, 'Amaranth', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 796, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_polenta_8bf2dfc74c855c91', 1, 'Polenta', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 797, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_wheat_berries_a5f5b81d54f83859', 1, 'Wheat berries', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 798, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_couscous_a5f0c8796a68c119', 1, 'Couscous', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 799, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_pearl_couscous_61741297b92c7060', 1, 'Pearl couscous', 'Grains & pasta', 'Grains', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 800, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_spaghetti_9f80b4359bb06ac3', 1, 'Spaghetti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 801, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_thin_spaghetti_cdb96a27332a3fcf', 1, 'Thin spaghetti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 802, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_angel_hair_b3766108329687b9', 1, 'Angel hair', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 803, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_linguine_1829858e6372df14', 1, 'Linguine', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 804, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_fettuccine_90bcc6bf29f21728', 1, 'Fettuccine', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 805, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_bucatini_98d22125331b7631', 1, 'Bucatini', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 806, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_pappardelle_8e4902db748a2980', 1, 'Pappardelle', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 807, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_penne_1f7e9aa43a7b3d6d', 1, 'Penne', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 808, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_rigatoni_a760c140f224736a', 1, 'Rigatoni', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 809, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_rotini_bacd67d6106d7558', 1, 'Rotini', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 810, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_fusilli_a448f20a5dc1863b', 1, 'Fusilli', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 811, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_farfalle_1765c1f9f4475bca', 1, 'Farfalle', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 812, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_elbow_macaroni_b2c60e8b40aaa360', 1, 'Elbow macaroni', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 813, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_cavatappi_9435fb39dbdb0a7c', 1, 'Cavatappi', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 814, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_orzo_00239a4ba5d39dc0', 1, 'Orzo', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 815, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_lasagna_sheets_d2366891760378d7', 1, 'Lasagna sheets', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 816, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_small_shells_0ab4f639bc7cee84', 1, 'Small shells', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 817, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_jumbo_shells_0253a3f80ca36434', 1, 'Jumbo shells', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 818, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_manicotti_a9be2c50201fe393', 1, 'Manicotti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 819, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_ziti_94b5655128fa6b9e', 1, 'Ziti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 820, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_campanelle_9d3fe7c8dd102d1a', 1, 'Campanelle', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 821, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_orecchiette_c4732112991177b4', 1, 'Orecchiette', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 822, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_ditalini_73f4c405b8a754ab', 1, 'Ditalini', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 823, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_whole_wheat_sp_f38075f5a416ea3a', 1, 'Whole wheat spaghetti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 824, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_whole_wheat_pe_9e23354b966bae91', 1, 'Whole wheat penne', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 825, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_chickpea_pasta_4e8ad23bfe145756', 1, 'Chickpea pasta', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 826, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_lentil_pasta_69597e27ca56f011', 1, 'Lentil pasta', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 827, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_gluten_free_sp_1807337f4fc15089', 1, 'Gluten-free spaghetti', 'Grains & pasta', 'Pasta', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 828, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_egg_noodles_dab4ce5e3f13bfe8', 1, 'Egg noodles', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 829, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_rice_vermicell_8f790628d556d560', 1, 'Rice vermicelli', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 830, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_pad_thai_noodl_de51cb44c1356106', 1, 'Pad Thai noodles', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 831, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_soba_a75eda2798824f45', 1, 'Soba', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 832, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_udon_313e62a0d6a946ca', 1, 'Udon', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 833, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_glass_noodles_55c089e6e25e9a56', 1, 'Glass noodles', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 834, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_lo_mein_noodle_2674cdf0ea656ffc', 1, 'Lo mein noodles', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 835, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_instant_ramen_e8a45251b5aade80', 1, 'Instant ramen', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 836, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_instant_pho_a2f47362787ed11b', 1, 'Instant pho', 'Grains & pasta', 'Noodles', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 837, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_black_beans_95d3df113bc7391c', 1, 'Black beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 838, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_pinto_beans_b148b5b745982b34', 1, 'Pinto beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 839, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_kidney_beans_ef84123aad9b94b1', 1, 'Kidney beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 840, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_navy_beans_0e30295b8d30bba3', 1, 'Navy beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 841, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_great_northern_e09977133995ae3b', 1, 'Great Northern beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 842, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_cannellini_bea_2a5c2f8273c32c00', 1, 'Cannellini beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 843, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_lima_beans_cc788681581f4f00', 1, 'Lima beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 844, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_mung_beans_75dd1283d26183c6', 1, 'Mung beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 845, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_adzuki_beans_a90f9cf110301db2', 1, 'Adzuki beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 846, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_chickpeas_7404d8aa026a8846', 1, 'Chickpeas', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 847, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_black_eyed_pea_8835125466ae3ef0', 1, 'Black-eyed peas', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 848, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_green_lentils_5652fa922fc4c639', 1, 'Green lentils', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 849, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_brown_lentils_dc867e7397bea918', 1, 'Brown lentils', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 850, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_red_lentils_505b9c815f63c52f', 1, 'Red lentils', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 851, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_black_lentils_1cb41574cc8816fa', 1, 'Black lentils', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 852, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_yellow_split_p_8a539acf7a3b6816', 1, 'Yellow split peas', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 853, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_green_split_pe_a1a036ada544f5cc', 1, 'Green split peas', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 854, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_fava_beans_4ca44f7a2ba96699', 1, 'Fava beans', 'Grains & pasta', 'Dry legumes', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 855, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_rice_pilaf_ced3869835737c0e', 1, 'Rice pilaf', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 856, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_spanish_rice_0b859c0b5619563a', 1, 'Spanish rice', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 857, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_red_beans_and_d4a69de6c6d2eadd', 1, 'Red beans and rice', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 858, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_mac_and_cheese_bc8b63a15bb335b8', 1, 'Mac and cheese mix', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 859, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_stuffing_mix_8bf989f49ae70075', 1, 'Stuffing mix', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 860, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_instant_mashed_58967d6ba50c32a5', 1, 'Instant mashed potatoes', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 861, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_scalloped_pota_5e9cd8c179613d1e', 1, 'Scalloped potatoes mix', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 862, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_taco_kit_8f0564cf9595199a', 1, 'Taco kit', 'Grains & pasta', 'Sides', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 863, '🍚', array['store','misomarket'], 4, 3, 10, 3, 8, 2, 0),
  ('grocery_sweet_corn_1d3647643dac6d98', 1, 'Sweet corn', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 864, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_creamed_corn_0fd1713a3e6f1f6d', 1, 'Creamed corn', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 865, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_green_beans_3fcecdf849baf2e7', 1, 'Green beans', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 866, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_french_cut_gre_8541917d7e63f84e', 1, 'French-cut green beans', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 867, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_green_peas_0cb33ac7b62fd8db', 1, 'Green peas', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 868, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_carrots_6002af88175a0342', 1, 'Carrots', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 869, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_mixed_vegetabl_bad16cf722be16eb', 1, 'Mixed vegetables', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 870, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_beets_37107548276e35f5', 1, 'Beets', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 871, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sliced_mushroo_ca93fc17fc615693', 1, 'Sliced mushrooms', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 872, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_artichoke_hear_ec9b27999213d0db', 1, 'Artichoke hearts', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 873, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_hearts_of_palm_99e6e6ba8f9b6bab', 1, 'Hearts of palm', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 874, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_asparagus_c32784c508e7c188', 1, 'Asparagus', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 875, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_spinach_90aeac4a1c3f62b0', 1, 'Spinach', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 876, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_potatoes_dcf779f343fa64a3', 1, 'Potatoes', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 877, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_hominy_e764abdc3f79289a', 1, 'Hominy', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 878, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_bamboo_shoots_5fa508d7cc936139', 1, 'Bamboo shoots', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 879, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_water_chestnut_e0664ed27e7a1a30', 1, 'Water chestnuts', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 880, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_green_chiles_f7431cd0d3865ddc', 1, 'Green chiles', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 881, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chipotles_in_a_785576377a0e8b11', 1, 'Chipotles in adobo', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 882, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pumpkin_puree_dfc933d44e983056', 1, 'Pumpkin purée', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 883, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sweet_potatoes_804eed6dbacf47ff', 1, 'Sweet potatoes', 'Canned & jarred', 'Vegetables', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 884, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_diced_tomatoes_5fc74ad871b75524', 1, 'Diced tomatoes', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 885, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_crushed_tomato_0ca7464e5dcf08af', 1, 'Crushed tomatoes', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 886, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_whole_peeled_t_b480aa25ab0660b4', 1, 'Whole peeled tomatoes', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 887, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_stewed_tomatoe_3e7790d8ff2ef304', 1, 'Stewed tomatoes', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 888, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_fire_roasted_t_1cfa615c7c1559ef', 1, 'Fire-roasted tomatoes', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 889, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_tomato_paste_89575ca0ba797919', 1, 'Tomato paste', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 890, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_tomato_sauce_e8cd6b4db3253418', 1, 'Tomato sauce', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 891, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_tomato_puree_86c0c0962a147b38', 1, 'Tomato purée', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 892, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_tomatoes_with_64213e769b9a2d04', 1, 'Tomatoes with green chiles', 'Canned & jarred', 'Tomatoes', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 893, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_black_beans_a3698d1860b427e8', 1, 'Black beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 894, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pinto_beans_3232a169c7187aa6', 1, 'Pinto beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 895, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_dark_red_kidne_0d3552c54db7bc4f', 1, 'Dark red kidney beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 896, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_light_red_kidn_a9d9758b2786b52a', 1, 'Light red kidney beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 897, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chickpeas_f1fac46c260654fe', 1, 'Chickpeas', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 898, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_white_beans_31ef7830846d81aa', 1, 'White beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 899, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_navy_beans_468af0a2d9a537f6', 1, 'Navy beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 900, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cannellini_bea_8c4d309623cdf6da', 1, 'Cannellini beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 901, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_lima_beans_725c9956ec78330e', 1, 'Lima beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 902, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_black_eyed_pea_9ccc64870e90e1bd', 1, 'Black-eyed peas', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 903, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_lentils_b1c3afe2fb110521', 1, 'Lentils', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 904, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_baked_beans_b2616d640e815efb', 1, 'Baked beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 905, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_refried_beans_e91673b50edf0568', 1, 'Refried beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 906, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chili_beans_79a3e7f63b2f95dd', 1, 'Chili beans', 'Canned & jarred', 'Beans', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 907, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_peach_slices_1f19439f78c490ec', 1, 'Peach slices', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 908, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pear_halves_3955599d3a14fbc0', 1, 'Pear halves', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 909, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pineapple_ring_2a37ec416b85a373', 1, 'Pineapple rings', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 910, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_crushed_pineap_8fc4dc25213c5bac', 1, 'Crushed pineapple', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 911, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pineapple_chun_098e8fa7d08347ec', 1, 'Pineapple chunks', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 912, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_mandarin_orang_6bc9e9a0dc1177eb', 1, 'Mandarin oranges', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 913, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_fruit_cocktail_c6a4a6da9fd84f59', 1, 'Fruit cocktail', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 914, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_apricot_halves_149f4c1436259e42', 1, 'Apricot halves', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 915, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cherries_d17c8aac4d35ad76', 1, 'Cherries', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 916, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_jackfruit_3b73cbebdf3bb599', 1, 'Jackfruit', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 917, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_lychees_b382da99c2dddc5b', 1, 'Lychees', 'Canned & jarred', 'Fruit', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 918, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chunk_light_tu_73b6e15b94baa0b5', 1, 'Chunk light tuna', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 919, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_albacore_tuna_03890d7cda893cef', 1, 'Albacore tuna', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 920, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pink_salmon_8e9a4465aa3154e5', 1, 'Pink salmon', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 921, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_red_salmon_234930277eb3aa73', 1, 'Red salmon', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 922, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sardines_db67b35216294226', 1, 'Sardines', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 923, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_anchovies_32a45f6b7ec54b1d', 1, 'Anchovies', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 924, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_mackerel_76f332974463222e', 1, 'Mackerel', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 925, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_clams_bba65c9887b024bb', 1, 'Clams', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 926, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_crabmeat_d2816f9ca98b5d5e', 1, 'Crabmeat', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 927, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_smoked_oysters_377a95af6eec1423', 1, 'Smoked oysters', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 928, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chicken_breast_365ee1441729d58b', 1, 'Chicken breast', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 929, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_corned_beef_066df39459649f7b', 1, 'Corned beef', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 930, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_vienna_sausage_378d39ae1743f67e', 1, 'Vienna sausages', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 931, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_luncheon_meat_0c57125f2f4908c7', 1, 'Luncheon meat', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 932, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_roast_beef_bf4b4a65729e7b38', 1, 'Roast beef', 'Canned & jarred', 'Meat & fish', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 933, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chicken_noodle_961e44ffe2812692', 1, 'Chicken noodle soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 934, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_tomato_soup_af74a7f1642101fd', 1, 'Tomato soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 935, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_minestrone_bd5bc8737a1151b2', 1, 'Minestrone', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 936, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_vegetable_soup_c76fee792bd24861', 1, 'Vegetable soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 937, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_vegetable_beef_3cdad9c6798dd257', 1, 'Vegetable beef soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 938, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chicken_and_ri_f1847e625b4049a5', 1, 'Chicken and rice soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 939, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_clam_chowder_fccb721d4149018d', 1, 'Clam chowder', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 940, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_lentil_soup_bf95c57884b66ec7', 1, 'Lentil soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 941, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_split_pea_soup_d61383893d4fb9ba', 1, 'Split pea soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 942, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_black_bean_sou_2d5686254e246b5f', 1, 'Black bean soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 943, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_french_onion_s_2e07dae58cc40bfe', 1, 'French onion soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 944, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cream_of_mushr_1fdc5f83a4dc14cd', 1, 'Cream of mushroom soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 945, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cream_of_chick_758101712778a5a2', 1, 'Cream of chicken soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 946, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cream_of_celer_8f47b1d8442ec7cf', 1, 'Cream of celery soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 947, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_potato_soup_00df4c020e62b814', 1, 'Potato soup', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 948, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_beef_stew_2f692503d5f7807b', 1, 'Beef stew', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 949, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_beef_chili_51e1f8e9c752d0a5', 1, 'Beef chili', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 950, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_vegetarian_chi_8d330c2bdcbf8e0d', 1, 'Vegetarian chili', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 951, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_canned_ravioli_1e9fe10e2122f7b7', 1, 'Canned ravioli', 'Canned & jarred', 'Soup', 'can', 'Grocery_Inventory.xlsx', 'Inventory', 952, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chicken_broth_c32dd006d8f134b6', 1, 'Chicken broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 953, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_beef_broth_f8d1112fd754f8e6', 1, 'Beef broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 954, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_vegetable_brot_6458a40e885a1eb6', 1, 'Vegetable broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 955, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_low_sodium_chi_7f318a1c415209fc', 1, 'Low-sodium chicken broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 956, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_low_sodium_bee_588d3c2be1613bd1', 1, 'Low-sodium beef broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 957, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_seafood_broth_9e2254b76124ddf3', 1, 'Seafood broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 958, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_chicken_bone_b_9c46f2528f6ee04e', 1, 'Chicken bone broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 959, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_beef_bone_brot_7e1d48382ba379c3', 1, 'Beef bone broth', 'Canned & jarred', 'Broth', 'carton', 'Grocery_Inventory.xlsx', 'Inventory', 960, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_dill_spears_3651906b6fc68732', 1, 'Dill spears', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 961, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_dill_chips_4e776b46856655c7', 1, 'Dill chips', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 962, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_bread_and_butt_58ef10a0393ac117', 1, 'Bread and butter pickles', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 963, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sweet_gherkins_00ac62ab3dd944e9', 1, 'Sweet gherkins', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 964, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_cornichons_93ee53c8663052ca', 1, 'Cornichons', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 965, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pickled_onions_f98a13cb2ea179e5', 1, 'Pickled onions', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 966, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pickled_jalape_cce685a661d89fb5', 1, 'Pickled jalapeños', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 967, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_pepperoncini_5873da2275f8ad49', 1, 'Pepperoncini', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 968, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_roasted_red_pe_d7123665722f881a', 1, 'Roasted red peppers', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 969, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_green_olives_e383cdceb2259741', 1, 'Green olives', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 970, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_black_olives_a4e849619fc2a494', 1, 'Black olives', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 971, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_kalamata_olive_49075ab6dd938a2d', 1, 'Kalamata olives', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 972, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_capers_2d8f18a0197c57c0', 1, 'Capers', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 973, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sauerkraut_6ec594800305e34c', 1, 'Sauerkraut', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 974, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_kimchi_2a2a35df91a71eaa', 1, 'Kimchi', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 975, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_giardiniera_bd8cc2d0f155eb5e', 1, 'Giardiniera', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 976, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_sun_dried_toma_acd21380ffe45610', 1, 'Sun-dried tomatoes', 'Canned & jarred', 'Pickles & olives', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 977, '🥫', array['store','misomarket'], 4, 3, 10, 3, 6, 3, 0),
  ('grocery_extra_virgin_o_ad73c96542373414', 1, 'Extra virgin olive oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 978, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_light_olive_oi_679bd8ab2936a467', 1, 'Light olive oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 979, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_canola_oil_62ada606ccbb3c2b', 1, 'Canola oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 980, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_vegetable_oil_ecf31cea53b77047', 1, 'Vegetable oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 981, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_corn_oil_560bd70a781017e4', 1, 'Corn oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 982, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_avocado_oil_3aa35b6d202cec99', 1, 'Avocado oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 983, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_peanut_oil_3c81b9ece10ad22d', 1, 'Peanut oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 984, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sunflower_oil_d6d848eeb0cea7a3', 1, 'Sunflower oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 985, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_safflower_oil_d478957a7fd5f892', 1, 'Safflower oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 986, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_grapeseed_oil_d485f42234e63323', 1, 'Grapeseed oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 987, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_coconut_oil_19c12fa1f5cf28bd', 1, 'Coconut oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 988, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_toasted_sesame_cfcee882c4a7d9af', 1, 'Toasted sesame oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 989, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sesame_oil_d6427ebef57bbed7', 1, 'Sesame oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 990, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_walnut_oil_892489c6fab75760', 1, 'Walnut oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 991, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_chili_oil_df11985dbce6d227', 1, 'Chili oil', 'Sauces & oils', 'Oil', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 992, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_distilled_whit_f9fd5b53044471a1', 1, 'Distilled white vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 993, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_apple_cider_vi_f6bf78c344d7a5b5', 1, 'Apple cider vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 994, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_balsamic_vineg_6249e51eae9342ad', 1, 'Balsamic vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 995, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_red_wine_vineg_052b6914ecfbd13a', 1, 'Red wine vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 996, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_white_wine_vin_ecaded3c528707ce', 1, 'White wine vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 997, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_rice_vinegar_7b2bbdc862f2fcdf', 1, 'Rice vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 998, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_malt_vinegar_f45895b91c8c0b36', 1, 'Malt vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 999, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sherry_vinegar_4edbae81d7cb9432', 1, 'Sherry vinegar', 'Sauces & oils', 'Vinegar', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1000, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_ketchup_3455beec9038c52b', 1, 'Ketchup', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1001, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_yellow_mustard_562e8e2f9eb5d07c', 1, 'Yellow mustard', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1002, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_dijon_mustard_ec34645223ac4f43', 1, 'Dijon mustard', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1003, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_spicy_brown_mu_6d882901fb553c08', 1, 'Spicy brown mustard', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1004, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_honey_mustard_8a4a69e0aa4d8993', 1, 'Honey mustard', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1005, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_mayonnaise_c4b0382cf3ff12fc', 1, 'Mayonnaise', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1006, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_light_mayonnai_76b2da58d983f590', 1, 'Light mayonnaise', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1007, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_vegan_mayonnai_25d1ea3a82a6389c', 1, 'Vegan mayonnaise', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1008, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_garlic_aioli_f36b8bb780cb29bd', 1, 'Garlic aioli', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1009, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_bbq_sauce_31241ad5c14316ac', 1, 'BBQ sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1010, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_hot_sauce_b198fe326cbc99dc', 1, 'Hot sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1011, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_buffalo_sauce_40f282704eea3f12', 1, 'Buffalo sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1012, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_steak_sauce_34b069ad871776a9', 1, 'Steak sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1013, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_worcestershire_07c879b9c69302da', 1, 'Worcestershire sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1014, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_liquid_smoke_5cc92f227674b7ac', 1, 'Liquid smoke', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1015, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_cocktail_sauce_48fd2d578cea6f09', 1, 'Cocktail sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1016, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_tartar_sauce_70906bfba1a80708', 1, 'Tartar sauce', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1017, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sweet_relish_0b069003966271db', 1, 'Sweet relish', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1018, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_lemon_juice_483c1afc2df6c37b', 1, 'Lemon juice', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1019, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_lime_juice_70844b7078a0a11c', 1, 'Lime juice', 'Sauces & oils', 'Condiments', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1020, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_ranch_dressing_ca286996bb3cad2e', 1, 'Ranch dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1021, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_caesar_dressin_26ca7a3bea22b215', 1, 'Caesar dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1022, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_italian_dressi_19927f2806df6571', 1, 'Italian dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1023, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_blue_cheese_dr_91c09b85754f8d9c', 1, 'Blue cheese dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1024, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_thousand_islan_bcc9070f7c84dbc5', 1, 'Thousand Island dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1025, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_french_dressin_56e05253169b2e65', 1, 'French dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1026, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_greek_dressing_2ecab88395b67ef2', 1, 'Greek dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1027, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_honey_mustard_3a9ff175ce72146c', 1, 'Honey mustard dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1028, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_balsamic_vinai_38b2ebbb9f906b43', 1, 'Balsamic vinaigrette dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1029, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_raspberry_vina_141d2bbc1894e930', 1, 'Raspberry vinaigrette dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1030, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_poppy_seed_dre_286b2431c8c7ef2d', 1, 'Poppy seed dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1031, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_green_goddess_a065ae488c400e9c', 1, 'Green goddess dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1032, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_asian_sesame_d_ac173c0559fe6aa8', 1, 'Asian sesame dressing', 'Sauces & oils', 'Dressings', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1033, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_marinara_8ff7bc02f3d45430', 1, 'Marinara', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1034, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_tomato_basil_s_d0361044d54b0965', 1, 'Tomato basil sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1035, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_vodka_sauce_c8ea7bdb4103d24c', 1, 'Vodka sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1036, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_arrabbiata_36dfec989c948b4d', 1, 'Arrabbiata', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1037, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_alfredo_sauce_c63987618f196172', 1, 'Alfredo sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1038, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_basil_pesto_6ab034db8f9f06f2', 1, 'Basil pesto', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1039, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sun_dried_toma_ffabbc71988374ed', 1, 'Sun-dried tomato pesto', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1040, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_pizza_sauce_e9818352d509a66b', 1, 'Pizza sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1041, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_bolognese_sauc_afcead6657ab7e3b', 1, 'Bolognese sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1042, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_four_cheese_sa_067463f5bfe38c38', 1, 'Four cheese sauce', 'Sauces & oils', 'Pasta sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1043, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_red_salsa_54c6340e1f6d3080', 1, 'Red salsa', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1044, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_salsa_verde_8a670b1db58f57de', 1, 'Salsa verde', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1045, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_mango_salsa_07860a52359900cc', 1, 'Mango salsa', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1046, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_taco_sauce_c7b29f5a5ef66f05', 1, 'Taco sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1047, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_enchilada_sauc_c066f50a7d7f4ab9', 1, 'Enchilada sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1048, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_mole_sauce_792b4e88a4a2e5a1', 1, 'Mole sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1049, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_soy_sauce_0011cdb73bfccd3a', 1, 'Soy sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1050, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_tamari_10c19a6b18b9ecf6', 1, 'Tamari', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1051, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_teriyaki_sauce_cbffae1e546c230e', 1, 'Teriyaki sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1052, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_hoisin_sauce_b497cb2e7c05d92b', 1, 'Hoisin sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1053, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_oyster_sauce_02c40f2d1d86aad3', 1, 'Oyster sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1054, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_fish_sauce_a3b7311c42b23d8b', 1, 'Fish sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1055, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sweet_chili_sa_5dd4c685d41918f6', 1, 'Sweet chili sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1056, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_sriracha_25fd830226b1bb22', 1, 'Sriracha', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1057, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_gochujang_60060540c929d93f', 1, 'Gochujang', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1058, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_miso_paste_d76cb3f40a71532c', 1, 'Miso paste', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1059, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_red_curry_past_b4770e2899e402e8', 1, 'Red curry paste', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1060, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_green_curry_pa_3d79139835855a0c', 1, 'Green curry paste', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1061, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_tikka_masala_s_98c33fae479aeb5b', 1, 'Tikka masala sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1062, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_mango_chutney_18c92f2766f2ec11', 1, 'Mango chutney', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1063, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_harissa_97a265a95a80e20d', 1, 'Harissa', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1064, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_tahini_05a749c0dd801c48', 1, 'Tahini', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1065, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_chili_crisp_c252a6c2a5579d06', 1, 'Chili crisp', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1066, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_ponzu_a40f6c52d8adc2cc', 1, 'Ponzu', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1067, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_peanut_sauce_4cd4c3079c64cdd7', 1, 'Peanut sauce', 'Sauces & oils', 'Global sauces', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1068, '🫙', array['store','misomarket'], 5, 3, 8, 3, 0, 2, 0),
  ('grocery_all_purpose_fl_5669da7474da0d70', 1, 'All-purpose flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1069, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_bread_flour_02b505abcc36012f', 1, 'Bread flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1070, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cake_flour_a21fbd6310f26948', 1, 'Cake flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1071, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_self_rising_fl_88e1bc568aa2dfa0', 1, 'Self-rising flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1072, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_whole_wheat_fl_f758e406b18ed49e', 1, 'Whole wheat flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1073, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_almond_flour_eeeaefd94b37de4e', 1, 'Almond flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1074, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_coconut_flour_9cd8cd820874490d', 1, 'Coconut flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1075, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_rice_flour_ce80751739bb4782', 1, 'Rice flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1076, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_oat_flour_4bc668e1dc09ba48', 1, 'Oat flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1077, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_gluten_free_fl_cad32c0c721a9c04', 1, 'Gluten-free flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1078, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chickpea_flour_32bda16399727d8d', 1, 'Chickpea flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1079, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_semolina_flour_99904cc6a60c29a8', 1, 'Semolina flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1080, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_rye_flour_f795e058ae6f875b', 1, 'Rye flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1081, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_pastry_flour_0075811772ae2489', 1, 'Pastry flour', 'Baking & spices', 'Flour', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1082, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cornmeal_6ebb3488b11d56a4', 1, 'Cornmeal', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1083, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_masa_harina_4345608d0b189d94', 1, 'Masa harina', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1084, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cornstarch_08666b1257c612d1', 1, 'Cornstarch', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1085, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_tapioca_starch_fe2daf2bfd9e9f55', 1, 'Tapioca starch', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1086, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_potato_starch_ac5439e4704962a5', 1, 'Potato starch', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1087, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_arrowroot_powd_02a2b9e9188d6b12', 1, 'Arrowroot powder', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1088, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_baking_soda_8a8d0fe5423a4598', 1, 'Baking soda', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1089, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_baking_powder_7a000b735ecc11c0', 1, 'Baking powder', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1090, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cream_of_tarta_fbd60526a6c36674', 1, 'Cream of tartar', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1091, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_active_dry_yea_5ee66e20d181a467', 1, 'Active dry yeast', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1092, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_instant_yeast_0d8aaa82c556a8d3', 1, 'Instant yeast', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1093, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_unflavored_gel_57aa28d8f487dd39', 1, 'Unflavored gelatin', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1094, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_xanthan_gum_787f5e7c6ef02322', 1, 'Xanthan gum', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1095, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cocoa_powder_c6b27b6dee8282ad', 1, 'Cocoa powder', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1096, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_shredded_cocon_b580f561bdcdaf46', 1, 'Shredded coconut', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1097, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_breadcrumbs_58745ec50c39e2b3', 1, 'Breadcrumbs', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1098, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_panko_00f00408787d77c9', 1, 'Panko', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1099, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_shortening_aa179014df8e1fac', 1, 'Shortening', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1100, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cooking_spray_3c0fe1a6d9c1e491', 1, 'Cooking spray', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1101, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_ghee_40b541d2ca4cfa7e', 1, 'Ghee', 'Baking & spices', 'Baking staples', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1102, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_granulated_sug_f21df3511efb508e', 1, 'Granulated sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1103, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_light_brown_su_832524f82884b70f', 1, 'Light brown sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1104, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dark_brown_sug_f4c4872dea4d3337', 1, 'Dark brown sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1105, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_powdered_sugar_c1174f247276726d', 1, 'Powdered sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1106, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cane_sugar_6cdd51602e136311', 1, 'Cane sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1107, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_coconut_sugar_4edf4baab9b07039', 1, 'Coconut sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1108, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_raw_sugar_427dde2c673d8e23', 1, 'Raw sugar', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1109, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_stevia_ac19689a18247638', 1, 'Stevia', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1110, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_monk_fruit_swe_a20b789e1f8926cd', 1, 'Monk fruit sweetener', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1111, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sucralose_8f9d73a9bfaaba20', 1, 'Sucralose', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1112, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_molasses_d0fc757757c2b697', 1, 'Molasses', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1113, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_light_corn_syr_afde4b925d29399f', 1, 'Light corn syrup', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1114, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dark_corn_syru_f950a5762a9c2ba0', 1, 'Dark corn syrup', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1115, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_agave_syrup_6a3c966881d0dd07', 1, 'Agave syrup', 'Baking & spices', 'Sweeteners', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1116, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_semi_sweet_cho_c905d71154e7e51f', 1, 'Semi-sweet chocolate chips', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1117, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_milk_chocolate_65604cdf985e0f05', 1, 'Milk chocolate chips', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1118, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dark_chocolate_4befaca3ff3bf3cd', 1, 'Dark chocolate chips', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1119, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_white_baking_c_b4e030a52fd79566', 1, 'White baking chips', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1120, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_butterscotch_c_a638f748094cb494', 1, 'Butterscotch chips', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1121, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_unsweetened_ba_fb8e121a42c6e75d', 1, 'Unsweetened baking chocolate', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1122, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_marshmallows_b664e7178c93df96', 1, 'Marshmallows', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1123, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_mini_marshmall_4f3a7786816675c5', 1, 'Mini marshmallows', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1124, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sprinkles_21d64bd30635cc56', 1, 'Sprinkles', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1125, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_food_coloring_20a19aea03bf9c9b', 1, 'Food coloring', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1126, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_vanilla_extrac_3f05076a7570ea5f', 1, 'Vanilla extract', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1127, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_almond_extract_bf19d119968f02bf', 1, 'Almond extract', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1128, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_peppermint_ext_d416bbddaf5a986d', 1, 'Peppermint extract', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1129, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_lemon_extract_97ff7098cde1da59', 1, 'Lemon extract', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1130, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_vanilla_frosti_804e76d07a698389', 1, 'Vanilla frosting', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1131, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chocolate_fros_05db48b039117521', 1, 'Chocolate frosting', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1132, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cream_cheese_f_112deed91abcc7f8', 1, 'Cream cheese frosting', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1133, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_apple_pie_fill_f7919068c7b0bbdb', 1, 'Apple pie filling', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1134, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cherry_pie_fil_97292c7c8996a75e', 1, 'Cherry pie filling', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1135, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_evaporated_mil_892f1b9c3617e39d', 1, 'Evaporated milk', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1136, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sweetened_cond_466c5911b40a5a66', 1, 'Sweetened condensed milk', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1137, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_coconut_milk_8b2e17fea8a159f6', 1, 'Coconut milk', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1138, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_coconut_cream_ada3f339870b8d5a', 1, 'Coconut cream', 'Baking & spices', 'Baking extras', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1139, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_yellow_cake_mi_a0144b032e0b8346', 1, 'Yellow cake mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1140, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chocolate_cake_b242854169ac1cf7', 1, 'Chocolate cake mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1141, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_white_cake_mix_78ea901fe518b3e1', 1, 'White cake mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1142, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_red_velvet_cak_ad0805a41814e73c', 1, 'Red velvet cake mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1143, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_brownie_mix_24288781e94dc1c9', 1, 'Brownie mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1144, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cornbread_mix_baaf262b4b2d8e95', 1, 'Cornbread mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1145, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_blueberry_muff_2e8b162b0ba03e95', 1, 'Blueberry muffin mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1146, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_biscuit_mix_9944232b533e8604', 1, 'Biscuit mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1147, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_pancake_mix_77fcf1d2221877f6', 1, 'Pancake mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1148, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_waffle_mix_fc0423d0065c6ccf', 1, 'Waffle mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1149, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_vanilla_puddin_104e748793487d69', 1, 'Vanilla pudding mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1150, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chocolate_pudd_69a3fb4a693021a1', 1, 'Chocolate pudding mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1151, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_strawberry_gel_6e1a82bd3546c7ec', 1, 'Strawberry gelatin mix', 'Baking & spices', 'Mixes', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1152, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_table_salt_ff7c612e08bf5369', 1, 'Table salt', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1153, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_kosher_salt_696162043b6d8ce6', 1, 'Kosher salt', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1154, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sea_salt_c6c0200a75242c79', 1, 'Sea salt', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1155, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_pink_salt_6a52cff656b2e16f', 1, 'Pink salt', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1156, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_black_pepper_a9f14be1545f55fb', 1, 'Black pepper', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1157, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_white_pepper_60a3d2816ad3170d', 1, 'White pepper', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1158, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_peppercorns_914699ddc772cb44', 1, 'Peppercorns', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1159, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_garlic_powder_bd7fda2eb8c3fd54', 1, 'Garlic powder', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1160, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_onion_powder_dec0b237342691f8', 1, 'Onion powder', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1161, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_garlic_salt_a9cd88072baea814', 1, 'Garlic salt', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1162, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chili_powder_294375a910001497', 1, 'Chili powder', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1163, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_paprika_650f5384fd61d593', 1, 'Paprika', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1164, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_smoked_paprika_74b0b0d3b12ddcfa', 1, 'Smoked paprika', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1165, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cayenne_pepper_0b82f5960457b26c', 1, 'Cayenne pepper', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1166, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_red_pepper_fla_02dfccdca502a0a1', 1, 'Red pepper flakes', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1167, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cumin_c52600840cd72126', 1, 'Cumin', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1168, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_coriander_b8a301ac02b9230e', 1, 'Coriander', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1169, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_turmeric_636d0280566bf6de', 1, 'Turmeric', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1170, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_curry_powder_4202e716541cffa1', 1, 'Curry powder', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1171, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_garam_masala_ce577f578d5d5893', 1, 'Garam masala', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1172, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_ground_ginger_df2693c180a6976a', 1, 'Ground ginger', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1173, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cinnamon_22ad8af178c42a9d', 1, 'Cinnamon', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1174, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cinnamon_stick_17b95961edcdb463', 1, 'Cinnamon sticks', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1175, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_nutmeg_5f400acc944c5ca3', 1, 'Nutmeg', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1176, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cloves_ab0445a2a1010def', 1, 'Cloves', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1177, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_allspice_0500391ce13b702b', 1, 'Allspice', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1178, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cardamom_4294e5b729360fa7', 1, 'Cardamom', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1179, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_star_anise_ac5b5113fba11320', 1, 'Star anise', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1180, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_ground_mustard_277ea1eacc9fd0f9', 1, 'Ground mustard', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1181, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_mustard_seeds_f2a658fa3163ff3e', 1, 'Mustard seeds', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1182, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_fennel_seeds_8c6e677a87f6995f', 1, 'Fennel seeds', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1183, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_caraway_seeds_1a842ce253d5c727', 1, 'Caraway seeds', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1184, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_poppy_seeds_70d5d22a7cca63ff', 1, 'Poppy seeds', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1185, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sesame_seeds_4b85209c513ab554', 1, 'Sesame seeds', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1186, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_celery_seed_08c40110142b92b2', 1, 'Celery seed', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1187, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_saffron_26737c2a7c750e99', 1, 'Saffron', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1188, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_sumac_92160bd8c93c41dd', 1, 'Sumac', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1189, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_zaatar_300b1bd4dd98690a', 1, 'Za’atar', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1190, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_basil_3492dfacf1dbd1e7', 1, 'Dried basil', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1191, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_oregano_f96f7721058c3be0', 1, 'Dried oregano', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1192, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_thyme_8045767508c4c35b', 1, 'Dried thyme', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1193, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_rosemary_0b43f586c0c1d528', 1, 'Dried rosemary', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1194, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_parsley_a97a416624402843', 1, 'Dried parsley', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1195, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_dill_828861c82f370ffb', 1, 'Dried dill', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1196, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_bay_leaves_078cbc96135863f9', 1, 'Bay leaves', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1197, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_dried_sage_5a25f8c54398ffd6', 1, 'Dried sage', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1198, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_italian_season_0c59ff4237302c2d', 1, 'Italian seasoning', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1199, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_taco_seasoning_5a0ad292af486908', 1, 'Taco seasoning', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1200, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_cajun_seasonin_b699954bb5a61128', 1, 'Cajun seasoning', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1201, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_poultry_season_d9638692c3b99d87', 1, 'Poultry seasoning', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1202, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_pumpkin_pie_sp_5cf258d59565de47', 1, 'Pumpkin pie spice', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1203, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_everything_bag_9f58f4b21bbd0834', 1, 'Everything bagel seasoning', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1204, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chinese_five_s_139495921a1b31d0', 1, 'Chinese five spice', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1205, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_lemon_pepper_288564545afc4231', 1, 'Lemon pepper', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1206, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_chicken_bouill_2d6c3aeaa034a3e8', 1, 'Chicken bouillon', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1207, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_beef_bouillon_c5587b67898c4a51', 1, 'Beef bouillon', 'Baking & spices', 'Seasonings', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1208, '🧂', array['store','misomarket'], 3, 2, 10, 3, 0, 2, 0),
  ('grocery_corn_flakes_6ab5af5f936a8295', 1, 'Corn flakes', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1209, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_frosted_flakes_fb3843cd044182e6', 1, 'Frosted flakes', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1210, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_bran_flakes_a90839c495a1c7e8', 1, 'Bran flakes', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1211, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_raisin_bran_d9aa77ac3ffab83c', 1, 'Raisin bran', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1212, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_shredded_wheat_e186ce78de444eca', 1, 'Shredded wheat', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1213, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_toasted_oat_ri_2171fbcb6916db93', 1, 'Toasted oat rings', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1214, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_honey_oat_ring_8a8f9b4f49b5da2a', 1, 'Honey oat rings', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1215, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_crispy_rice_ce_41c473e70273ba10', 1, 'Crispy rice cereal', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1216, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_cinnamon_squar_221fd252b30a516d', 1, 'Cinnamon squares', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1217, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_fruit_loops_39a7e5295c8b0581', 1, 'Fruit loops', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1218, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_chocolate_puff_6428b676a992c3ac', 1, 'Chocolate puffs', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1219, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_peanut_butter_eaa964406fd15400', 1, 'Peanut butter cereal', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1220, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_honey_corn_cer_29433d244f94e42e', 1, 'Honey corn cereal', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1221, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_multigrain_squ_8d4ed65bab90473e', 1, 'Multigrain squares', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1222, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_muesli_17dda3d98d957104', 1, 'Muesli', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1223, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_honey_granola_208064c577cecb78', 1, 'Honey granola', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1224, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_chocolate_gran_610f06ba9ff003d9', 1, 'Chocolate granola', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1225, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_maple_pecan_gr_f4d3fd936ff4ac4b', 1, 'Maple pecan granola', 'Breakfast & spreads', 'Cereal', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1226, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_rolled_oats_9f09818b937182aa', 1, 'Rolled oats', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1227, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_quick_oats_bec9327e4ab13467', 1, 'Quick oats', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1228, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_steel_cut_oats_098fd294c9cc60c8', 1, 'Steel-cut oats', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1229, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_instant_oatmea_c2dc96d7ccfed1d4', 1, 'Instant oatmeal', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1230, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_maple_brown_su_a6576aaa46369b8d', 1, 'Maple brown sugar oatmeal', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1231, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_apple_cinnamon_f3d770059e6594b4', 1, 'Apple cinnamon oatmeal', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1232, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_cream_of_wheat_2b612e65cb677a15', 1, 'Cream of wheat', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1233, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_instant_grits_9fee92489030f768', 1, 'Instant grits', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1234, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_stone_ground_g_6971c3f2c1d2e135', 1, 'Stone-ground grits', 'Breakfast & spreads', 'Hot cereal', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1235, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_creamy_peanut_018c092780e6704b', 1, 'Creamy peanut butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1236, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_crunchy_peanut_b5ed4c66b85062af', 1, 'Crunchy peanut butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1237, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_almond_butter_54bdb43efc804f5c', 1, 'Almond butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1238, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_cashew_butter_3a00df219fbd9035', 1, 'Cashew butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1239, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_sunflower_seed_244d73ce2551d810', 1, 'Sunflower seed butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1240, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_chocolate_haze_15191a65ad4ef4ad', 1, 'Chocolate hazelnut spread', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1241, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_cookie_butter_b6958d9444403a4c', 1, 'Cookie butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1242, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_apple_butter_ecc59cbbb51cb3ba', 1, 'Apple butter', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1243, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_strawberry_jam_f01f351b7acbb549', 1, 'Strawberry jam', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1244, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_raspberry_jam_fb1b761221c0f1d3', 1, 'Raspberry jam', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1245, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_blackberry_jam_9d9ff98a848d7a8b', 1, 'Blackberry jam', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1246, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_apricot_preser_54be90397995b334', 1, 'Apricot preserves', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1247, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_peach_preserve_f04c21296dca7377', 1, 'Peach preserves', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1248, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_orange_marmala_afa8c211fd32866a', 1, 'Orange marmalade', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1249, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_grape_jelly_b645b4f47700736b', 1, 'Grape jelly', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1250, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_apple_jelly_0c23bee71e80448b', 1, 'Apple jelly', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1251, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_blueberry_jam_018bcafac04c9a41', 1, 'Blueberry jam', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1252, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_lemon_curd_f5dbb4c751e3f5a1', 1, 'Lemon curd', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1253, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_honey_8289c495616fd44b', 1, 'Honey', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1254, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_maple_syrup_6d2cab977d569e82', 1, 'Maple syrup', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1255, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_pancake_syrup_09e8d801567ea4b7', 1, 'Pancake syrup', 'Breakfast & spreads', 'Spreads', 'jar', 'Grocery_Inventory.xlsx', 'Inventory', 1256, '🥣', array['store','misomarket'], 4, 3, 10, 3, 8, 4, 0),
  ('grocery_classic_potato_034c5ea6c15ef473', 1, 'Classic potato chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1257, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_bbq_potato_chi_83a0c84a7ce8e1ef', 1, 'BBQ potato chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1258, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_sour_cream_and_0dc093dfe8cf5793', 1, 'Sour cream and onion chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1259, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_salt_and_vineg_a0bb5f897bd9889a', 1, 'Salt and vinegar chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1260, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_kettle_chips_dd47986e45ade844', 1, 'Kettle chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1261, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dill_pickle_ch_4119a08f2ed34a30', 1, 'Dill pickle chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1262, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_jalapeno_chips_12c0c0c374b24c2b', 1, 'Jalapeño chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1263, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_tortilla_chips_9a22d8b426fcf673', 1, 'Tortilla chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1264, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_blue_corn_chip_40e9c9b36ab8418e', 1, 'Blue corn chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1265, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_nacho_cheese_c_f6b9f610441f8003', 1, 'Nacho cheese chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1266, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_corn_chips_b07b591d111fa24a', 1, 'Corn chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1267, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pita_chips_4ac6d23516423221', 1, 'Pita chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1268, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_plantain_chips_e74b6646c1749905', 1, 'Plantain chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1269, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_banana_chips_0f6bae9eea84ff68', 1, 'Banana chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1270, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_veggie_straws_cecad874108c1b7b', 1, 'Veggie straws', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1271, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_cheese_puffs_b9dae608829ce4a0', 1, 'Cheese puffs', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1272, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pork_rinds_f0ef0be1343af6bb', 1, 'Pork rinds', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1273, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_lentil_chips_dda2468b59018432', 1, 'Lentil chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1274, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_bagel_chips_5f7b4b99b9bab78a', 1, 'Bagel chips', 'Snacks', 'Chips', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1275, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_saltines_dab78f16186c8521', 1, 'Saltines', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1276, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_butter_cracker_3acaaf9e97775195', 1, 'Butter crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1277, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_whole_wheat_cr_0cf9477cc8211c70', 1, 'Whole wheat crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1278, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_cheese_cracker_f4c24e42f0e87204', 1, 'Cheese crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1279, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_graham_cracker_721e64ff06c781e7', 1, 'Graham crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1280, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_rice_crackers_deadb52b6829aa79', 1, 'Rice crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1281, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_water_crackers_58df76f9166854e1', 1, 'Water crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1282, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_multigrain_cra_787bdd15451ae69b', 1, 'Multigrain crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1283, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_gluten_free_cr_ec20d6f7dc0d1806', 1, 'Gluten-free crackers', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1284, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_matzo_841c2e545589f9a6', 1, 'Matzo', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1285, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_rice_cakes_25f0ecdf336a94b8', 1, 'Rice cakes', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1286, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_breadsticks_60ea0f78dec60633', 1, 'Breadsticks', 'Snacks', 'Crackers', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1287, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pretzel_twists_87964c5d9c4565f8', 1, 'Pretzel twists', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1288, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pretzel_sticks_d908f433321d6699', 1, 'Pretzel sticks', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1289, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_peanut_butter_3faec2cd148401b0', 1, 'Peanut butter pretzels', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1290, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_snack_mix_af6854b888ecc4a3', 1, 'Snack mix', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1291, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_butter_popcorn_775c14fd1626c0fd', 1, 'Butter popcorn', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1292, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_cheddar_popcor_cafe78796ffffdf5', 1, 'Cheddar popcorn', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1293, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_kettle_corn_fe660222b91bb71a', 1, 'Kettle corn', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1294, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_popcorn_kernel_8ba3290e082562bf', 1, 'Popcorn kernels', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1295, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_microwave_popc_591438594e4e90b7', 1, 'Microwave popcorn', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1296, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_seaweed_snacks_a919522d3783782b', 1, 'Seaweed snacks', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1297, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_roasted_chickp_70689ef2bc35b3f3', 1, 'Roasted chickpeas', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1298, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_beef_jerky_aa645008208fa9c2', 1, 'Beef jerky', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1299, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_turkey_jerky_7b95e7642739ed3e', 1, 'Turkey jerky', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1300, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_beef_sticks_24ee59f2a63b55b7', 1, 'Beef sticks', 'Snacks', 'Savory snacks', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1301, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_almonds_bcfe9e84ca38219b', 1, 'Almonds', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1302, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_walnuts_e16e78d9f5305cc2', 1, 'Walnuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1303, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_cashews_7edbf6b3248e31aa', 1, 'Cashews', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1304, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pecans_aab7e0f6be3f217b', 1, 'Pecans', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1305, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pistachios_ab0c8b6201c90e2c', 1, 'Pistachios', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1306, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_peanuts_4bc3fc858437eaa4', 1, 'Peanuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1307, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_hazelnuts_ea82cf63a5dd282c', 1, 'Hazelnuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1308, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_macadamia_nuts_225ca4eb4868abb2', 1, 'Macadamia nuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1309, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_brazil_nuts_4f77dcb57510e345', 1, 'Brazil nuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1310, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pine_nuts_f8488696ff5cd931', 1, 'Pine nuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1311, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_mixed_nuts_728664bdce63b1fb', 1, 'Mixed nuts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1312, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_pumpkin_seeds_941bd0cc7b02f3ea', 1, 'Pumpkin seeds', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1313, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_sunflower_seed_e15d61120040f296', 1, 'Sunflower seeds', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1314, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_chia_seeds_b0481c003ccd458f', 1, 'Chia seeds', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1315, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_flaxseed_8baab6f26f7eab74', 1, 'Flaxseed', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1316, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_hemp_hearts_89dd64543b7c3681', 1, 'Hemp hearts', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1317, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_trail_mix_45935095433fc6c3', 1, 'Trail mix', 'Snacks', 'Nuts & seeds', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1318, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_raisins_a7212731990953d4', 1, 'Raisins', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1319, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_golden_raisins_21770e7c229f72f1', 1, 'Golden raisins', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1320, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_cranberr_03cf4dd320727385', 1, 'Dried cranberries', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1321, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_apricots_75a91d9f59c4a675', 1, 'Dried apricots', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1322, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_mango_b6b0a814f7dde8de', 1, 'Dried mango', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1323, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_pineappl_4f48e43a0b6eb7fe', 1, 'Dried pineapple', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1324, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_figs_41fea8f4d70d56af', 1, 'Dried figs', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1325, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_prunes_071c16fde117bbc0', 1, 'Prunes', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1326, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dried_cherries_642871eafb910d24', 1, 'Dried cherries', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1327, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_apple_chips_16b8ff5c6d577e4d', 1, 'Apple chips', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1328, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_freeze_dried_s_bd00954b57440c60', 1, 'Freeze-dried strawberries', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1329, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_dates_bc4ea2b9c2b17cba', 1, 'Dates', 'Snacks', 'Dried fruit', 'bag', 'Grocery_Inventory.xlsx', 'Inventory', 1330, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_granola_bars_59243bf0a1f89100', 1, 'Granola bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1331, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_protein_bars_d85361e83e45bb34', 1, 'Protein bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1332, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_fruit_bars_e7a801e2397faf3b', 1, 'Fruit bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1333, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_cereal_bars_5e66724ce2aab9b8', 1, 'Cereal bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1334, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_fig_bars_cf62164cd44354e4', 1, 'Fig bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1335, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_oat_bars_71a707f66ea32144', 1, 'Oat bars', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1336, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_fruit_snacks_31b08967a3a4b02e', 1, 'Fruit snacks', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1337, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_fruit_leather_0f0dc509ca5334cf', 1, 'Fruit leather', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1338, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_applesauce_cup_2c184c930cdfa78d', 1, 'Applesauce cups', 'Snacks', 'Bars', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1339, '🍿', array['store','misomarket'], 3, 2, 12, 4, 5, 5, 0),
  ('grocery_chocolate_chip_16b1e79cb43b9173', 1, 'Chocolate chip cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1340, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_double_chocola_5062b5127d0c2972', 1, 'Double chocolate cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1341, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_sugar_cookies_f15d410db30642e1', 1, 'Sugar cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1342, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_peanut_butter_0e037c0f09a00bfc', 1, 'Peanut butter cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1343, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_oatmeal_raisin_8894f737eadfc9ad', 1, 'Oatmeal raisin cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1344, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_shortbread_3e6b66e5d963c466', 1, 'Shortbread', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1345, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_sand_9131e2042fa71ad4', 1, 'Chocolate sandwich cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1346, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_vanilla_sandwi_570f3158988630f0', 1, 'Vanilla sandwich cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1347, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_gingersnaps_7cf30b382f36e409', 1, 'Gingersnaps', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1348, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_vanilla_wafers_243061e814bc5d4c', 1, 'Vanilla wafers', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1349, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_butter_cookies_f512181bde3f3f1d', 1, 'Butter cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1350, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_snickerdoodles_d80983583d24a670', 1, 'Snickerdoodles', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1351, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_biscotti_3c30d4b0cdd1455a', 1, 'Biscotti', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1352, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_coconut_macaro_9b8d8bcb8309798f', 1, 'Coconut macaroons', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1353, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_wafer_cookies_1524f1c9a23f5597', 1, 'Wafer cookies', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1354, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_animal_cracker_471f289e3856fa3b', 1, 'Animal crackers', 'Cookies & candy', 'Cookies', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1355, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_milk_chocolate_76c4ead926e02038', 1, 'Milk chocolate bar', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1356, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_dark_chocolate_424575a7341ed08c', 1, 'Dark chocolate bar', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1357, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_white_chocolat_6febf2ae5d1face9', 1, 'White chocolate bar', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1358, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_almo_7a2d55dbe6d94adb', 1, 'Chocolate almonds', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1359, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_rais_6b520119c05a64a7', 1, 'Chocolate raisins', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1360, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_peanut_butter_265de1738b745221', 1, 'Peanut butter cups', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1361, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_truf_c5dce0a6cfe56654', 1, 'Chocolate truffles', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1362, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_caramel_chocol_3e1499f457ee71b7', 1, 'Caramel chocolate bar', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1363, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_wafe_1cd9a78eb81f34c7', 1, 'Chocolate wafers', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1364, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_cand_11011ca24db8a597', 1, 'Chocolate candy pieces', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1365, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chocolate_mint_87d8af92cfa87829', 1, 'Chocolate mints', 'Cookies & candy', 'Chocolate', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1366, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_gummy_bears_3b23e49fc1ec28ef', 1, 'Gummy bears', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1367, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_gummy_worms_5ba30ad45f78acf9', 1, 'Gummy worms', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1368, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_sour_gummies_5470c18282f6d347', 1, 'Sour gummies', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1369, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_jelly_beans_80f54b145461adc8', 1, 'Jelly beans', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1370, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_fruit_chews_e0f696bf5a465e1e', 1, 'Fruit chews', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1371, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_licorice_twist_ff72000e12fa3b47', 1, 'Licorice twists', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1372, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_caramels_b4fd4eb3e2576e82', 1, 'Caramels', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1373, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_toffee_ee8344e2394f70c6', 1, 'Toffee', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1374, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_hard_candy_d1f64838600e881a', 1, 'Hard candy', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1375, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_lollipops_02c8bdad7e53bcf8', 1, 'Lollipops', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1376, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_marshmallow_tr_65648b4c1ae33495', 1, 'Marshmallow treats', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1377, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_cotton_candy_59e76c55642c5f19', 1, 'Cotton candy', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1378, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_peppermints_5ed78e6c82568fec', 1, 'Peppermints', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1379, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_chewing_gum_ebc95644a6665acf', 1, 'Chewing gum', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1380, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_bubble_gum_5ad49719b4072f09', 1, 'Bubble gum', 'Cookies & candy', 'Candy', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1381, '🍪', array['store','misomarket'], 2, 2, 12, 4, 3, 6, 0),
  ('grocery_spring_water_d563db656eeb1858', 1, 'Spring water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1382, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_purified_water_5c61289246f3b735', 1, 'Purified water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1383, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_distilled_wate_e543154837e62021', 1, 'Distilled water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1384, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_alkaline_water_113457898665eea1', 1, 'Alkaline water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1385, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_mineral_water_dd0f18fbf93249d8', 1, 'Mineral water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1386, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_sparkling_wate_69dd90dd79be4524', 1, 'Sparkling water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1387, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lime_sparkling_139d1affc4b505d5', 1, 'Lime sparkling water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1388, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lemon_sparklin_11ff1c309ac733d3', 1, 'Lemon sparkling water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1389, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_berry_sparklin_ca4787f8fb5247af', 1, 'Berry sparkling water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1390, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_electrolyte_wa_53f5e41918a49b5f', 1, 'Electrolyte water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1391, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_coconut_water_041691319d388dcd', 1, 'Coconut water', 'Beverages', 'Water', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1392, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_orange_juice_581184a972a6b278', 1, 'Orange juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1393, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_apple_juice_a91971653ccbd006', 1, 'Apple juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1394, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_grape_juice_89321153051203bb', 1, 'Grape juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1395, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_white_grape_ju_f76542b441c60794', 1, 'White grape juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1396, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_cranberry_juic_e23f0de3abd3c703', 1, 'Cranberry juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1397, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_pineapple_juic_fd23e3aa36323bc6', 1, 'Pineapple juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1398, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_grapefruit_jui_efca197cf78a7ee0', 1, 'Grapefruit juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1399, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_pomegranate_ju_81051dbc9457532c', 1, 'Pomegranate juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1400, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_prune_juice_603e9f9707f0160f', 1, 'Prune juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1401, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_tomato_juice_2700a94d417f8312', 1, 'Tomato juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1402, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_carrot_juice_1403b627c219555a', 1, 'Carrot juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1403, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_vegetable_blen_083e23abd116c7c9', 1, 'Vegetable blend juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1404, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_mango_juice_278845c29e4dbb7a', 1, 'Mango juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1405, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_guava_juice_cb932085afe2ae31', 1, 'Guava juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1406, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_apple_cranberr_45f2bf6e8af72a16', 1, 'Apple cranberry juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1407, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_tart_cherry_ju_930536af9752a555', 1, 'Tart cherry juice', 'Beverages', 'Juice', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1408, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_cola_d3feba7e7cd2dbf7', 1, 'Cola', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1409, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_diet_cola_77a0158c0dfc6187', 1, 'Diet cola', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1410, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_zero_sugar_col_87dad6dcefba4894', 1, 'Zero sugar cola', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1411, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_cherry_cola_61fdc6a57ff4028e', 1, 'Cherry cola', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1412, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_root_beer_4c90e2f7f5e33a42', 1, 'Root beer', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1413, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_cream_soda_93f687cb64a1c4ef', 1, 'Cream soda', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1414, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_ginger_ale_9dd6f3b6c0c6a312', 1, 'Ginger ale', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1415, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_ginger_beer_aa605556b323421a', 1, 'Ginger beer', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1416, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lemon_lime_sod_35d889607bbcf0c7', 1, 'Lemon-lime soda', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1417, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_orange_soda_af2d8f78d5e9ad76', 1, 'Orange soda', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1418, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_grape_soda_eb4610daa4696f3e', 1, 'Grape soda', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1419, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_club_soda_4c24a3c5b228061b', 1, 'Club soda', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1420, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_tonic_water_cee5bc90318d62f0', 1, 'Tonic water', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1421, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lemonade_3aae38176daaf8ce', 1, 'Lemonade', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1422, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_pink_lemonade_34c2ac8da4f98ddb', 1, 'Pink lemonade', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1423, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_fruit_punch_3c528cb8549552c8', 1, 'Fruit punch', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1424, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_apple_cider_5a5e55e7a9804f9f', 1, 'Apple cider', 'Beverages', 'Soft drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1425, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_sweet_tea_7ce216b38e34211d', 1, 'Sweet tea', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1426, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_unsweetened_ic_f833c77331e181c6', 1, 'Unsweetened iced tea', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1427, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_peach_tea_eda37a57ce19233c', 1, 'Peach tea', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1428, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_green_iced_tea_970d304742ad56de', 1, 'Green iced tea', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1429, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_kombucha_ae1a572d6b53c6de', 1, 'Kombucha', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1430, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_sports_drink_36b249094dd3d5b1', 1, 'Sports drink', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1431, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_energy_drink_8f6c9a8ba5f4943f', 1, 'Energy drink', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1432, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_protein_shake_a27ac410561db79f', 1, 'Protein shake', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1433, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_meal_replaceme_9aed60e09a236b4b', 1, 'Meal replacement shake', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1434, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_cold_brew_coff_f975f9e4e89e6fb2', 1, 'Cold brew coffee', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1435, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_iced_latte_040b520eb7cd5280', 1, 'Iced latte', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1436, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_fruit_smoothie_9b5c22f83c6c61cd', 1, 'Fruit smoothie', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1437, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_probiotic_drin_71f002aed8ba88b2', 1, 'Probiotic drink', 'Beverages', 'Other drinks', 'bottle', 'Grocery_Inventory.xlsx', 'Inventory', 1438, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_light_roast_gr_b802a87e51eb97df', 1, 'Light roast ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1439, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_light_roast_co_4830d0fc33618c81', 1, 'Light roast coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1440, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_light_roast_wh_712dbff3b48a7a34', 1, 'Light roast whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1441, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_medium_roast_g_1957785e4b5d4035', 1, 'Medium roast ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1442, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_medium_roast_c_3166f2802bd7ff06', 1, 'Medium roast coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1443, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_medium_roast_w_c6fff9ace7f8caeb', 1, 'Medium roast whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1444, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_dark_roast_gro_0e59bba14643c77c', 1, 'Dark roast ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1445, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_dark_roast_cof_7a5b39fb14a7cd1e', 1, 'Dark roast coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1446, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_dark_roast_who_5aff76d3a776a486', 1, 'Dark roast whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1447, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_french_roast_g_fb26235f9d6a5d95', 1, 'French roast ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1448, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_french_roast_c_1aa73dd512dc1325', 1, 'French roast coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1449, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_french_roast_w_19b57ca537e74071', 1, 'French roast whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1450, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_espresso_roast_8c96e28a8e3b0e17', 1, 'Espresso roast ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1451, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_espresso_roast_3efedf34a595e2b8', 1, 'Espresso roast coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1452, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_espresso_roast_28f646f6d0f8337d', 1, 'Espresso roast whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1453, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_decaf_ground_c_2df3e4da4777660d', 1, 'Decaf ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1454, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_decaf_coffee_p_224fcd1e9d5ffd9e', 1, 'Decaf coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1455, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_decaf_whole_be_7ba2067fc1d5de84', 1, 'Decaf whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1456, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_colombian_grou_d7adc17a8b4f82f4', 1, 'Colombian ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1457, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_colombian_coff_8f5ae3c99d8a2822', 1, 'Colombian coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1458, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_colombian_whol_0d853c948116e039', 1, 'Colombian whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1459, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_hazelnut_groun_6e608115329ad55b', 1, 'Hazelnut ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1460, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_hazelnut_coffe_fc20278ce74fc72f', 1, 'Hazelnut coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1461, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_hazelnut_whole_42136efbe5945d02', 1, 'Hazelnut whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1462, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_vanilla_ground_69a231f57c03eae9', 1, 'Vanilla ground coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1463, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_vanilla_coffee_17e47512cac441fa', 1, 'Vanilla coffee pods', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1464, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_vanilla_whole_940e8bcab5b6c6f0', 1, 'Vanilla whole bean coffee', 'Beverages', 'Coffee', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1465, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_black_tea_abdcba2e9658f8b4', 1, 'Black tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1466, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_green_tea_4da7036e31763823', 1, 'Green tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1467, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_white_tea_796f30a25668fb6b', 1, 'White tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1468, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_oolong_tea_5641b7ded7865df0', 1, 'Oolong tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1469, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_earl_grey_tea_f4f33dd7cf25fc8a', 1, 'Earl Grey tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1470, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_english_breakf_1921fd24baeceb90', 1, 'English breakfast tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1471, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_chai_tea_89610eacca13d39d', 1, 'Chai tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1472, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_peppermint_tea_62501cd5c9792597', 1, 'Peppermint tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1473, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_chamomile_tea_0a469cb9223b1c31', 1, 'Chamomile tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1474, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_hibiscus_tea_8746b67397694458', 1, 'Hibiscus tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1475, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lemon_ginger_t_868af86344ff4e92', 1, 'Lemon ginger tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1476, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_jasmine_tea_de4b1731fe5b88c5', 1, 'Jasmine tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1477, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_rooibos_tea_8f81faef0c0ab05d', 1, 'Rooibos tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1478, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_decaf_black_te_4296e4556799fc59', 1, 'Decaf black tea', 'Beverages', 'Tea', 'box', 'Grocery_Inventory.xlsx', 'Inventory', 1479, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_matcha_powder_aac24e5e7d7b79b5', 1, 'Matcha powder', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1480, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_instant_coffee_de8e2776bc247021', 1, 'Instant coffee', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1481, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_instant_espres_4f9e50bb47bf29ca', 1, 'Instant espresso', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1482, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_hot_chocolate_542a70b91be71e25', 1, 'Hot chocolate mix', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1483, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_chocolate_milk_eaca54b88d6e0c1e', 1, 'Chocolate milk powder', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1484, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_chocolate_syru_f596a4d66c29a416', 1, 'Chocolate syrup', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1485, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_lemonade_mix_86b80977410b49d0', 1, 'Lemonade mix', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1486, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_iced_tea_mix_7ee689fed7b07895', 1, 'Iced tea mix', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1487, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_electrolyte_po_1ce7bc1f027e6988', 1, 'Electrolyte powder', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1488, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_whey_protein_p_861e6c9f048a2223', 1, 'Whey protein powder', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1489, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_pea_protein_po_50b81d4b3a46d050', 1, 'Pea protein powder', 'Beverages', 'Drink mixes', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1490, '🧃', array['store','misomarket'], 3, 2, 12, 4, 0, 4, 16),
  ('grocery_apple_baby_pur_61c98f8adeb33652', 1, 'Apple baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1491, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_pear_baby_pure_db747b806c350d05', 1, 'Pear baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1492, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_peach_baby_pur_11e4c7a48642e3e5', 1, 'Peach baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1493, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_banana_baby_pu_469b7aa62d3b573e', 1, 'Banana baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1494, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_prune_baby_pur_931be14124a71d60', 1, 'Prune baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1495, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_carrot_baby_pu_8c7d9287db6e08f9', 1, 'Carrot baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1496, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_pea_baby_puree_1aedaeef91967451', 1, 'Pea baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1497, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_sweet_potato_b_1941ee020931d74d', 1, 'Sweet potato baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1498, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_squash_baby_pu_4e9725cac6e8dd19', 1, 'Squash baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1499, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_apple_spinach_eca9c0703e771ffc', 1, 'Apple spinach baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1500, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_apple_blueberr_c66e9a810b44a32a', 1, 'Apple blueberry baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1501, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_mango_banana_b_07e5d88196f6fedc', 1, 'Mango banana baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1502, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_chicken_and_ri_ffedc60902baa9d9', 1, 'Chicken and rice baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1503, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_turkey_and_veg_2a7479c44202557f', 1, 'Turkey and vegetables baby purée', 'Baby & toddler', 'Baby food', 'pouch', 'Grocery_Inventory.xlsx', 'Inventory', 1504, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_infant_oatmeal_da47d246b4dccc22', 1, 'Infant oatmeal', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1505, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_infant_rice_ce_5052f57ddec33c4f', 1, 'Infant rice cereal', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1506, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_multigrain_bab_c051c2e906c045e4', 1, 'Multigrain baby cereal', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1507, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_toddler_puffs_548bb7d7736d9f27', 1, 'Toddler puffs', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1508, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_yogurt_melts_c1d6298965421eb8', 1, 'Yogurt melts', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1509, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_teething_biscu_8cac2a5b81ec7b1a', 1, 'Teething biscuits', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1510, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_toddler_pasta_6eb29dfcbeab26a5', 1, 'Toddler pasta meal', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1511, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_milk_based_inf_626547b6cbf701de', 1, 'Milk-based infant formula', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1512, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_soy_infant_for_178015bcffafb045', 1, 'Soy infant formula', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1513, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0),
  ('grocery_ready_to_feed_af1640e617b0c7ae', 1, 'Ready-to-feed infant formula', 'Baby & toddler', 'Other baby foods', 'pack', 'Grocery_Inventory.xlsx', 'Inventory', 1514, '🍼', array['store','misomarket'], 6, 4, 8, 3, 6, 3, 0);

insert into pigcity_private.store_product_catalog
  (sku, display_name, shop_types, price_coins, initial_stock, meal_boost, joy_boost)
select sku, display_name, shop_types, price_coins, initial_stock, meal_boost, joy_boost
from public.grocery_product_definitions;
alter table public.grocery_product_definitions add constraint grocery_product_store_catalog_fk
  foreign key (sku) references pigcity_private.store_product_catalog(sku);

create index grocery_product_definitions_department_category on public.grocery_product_definitions(department, category, display_name);
alter table public.grocery_product_definitions enable row level security;
revoke all on public.grocery_product_definitions from public, anon, authenticated;
grant select on public.grocery_product_definitions to anon, authenticated;
create policy grocery_product_definitions_read on public.grocery_product_definitions
  for select to anon, authenticated using (true);
comment on table public.grocery_product_definitions is 'Workbook-derived stable SKU and exact source metadata. Price, wholesale cost, capacity, reorder and use boosts are explicitly generated game configuration.';

create table public.town_store_consumptions (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  pig_tracking_id uuid not null,
  sku text not null references pigcity_private.store_product_catalog(sku),
  quantity integer not null check (quantity = 1),
  bag_quantity_after integer not null check (bag_quantity_after >= 0),
  meal_boost integer not null check (meal_boost between 0 and 100),
  joy_boost integer not null check (joy_boost between 0 and 100),
  water_boost integer not null check (water_boost between 0 and 100),
  profile_meals_after numeric not null check (profile_meals_after between 0 and 100),
  profile_joy_after numeric not null check (profile_joy_after between 0 and 100),
  profile_water_after numeric not null check (profile_water_after between 0 and 100),
  expected_version integer not null check (expected_version > 0),
  result_version integer not null check (result_version > expected_version),
  simulation_time numeric check (simulation_time >= 0 and simulation_time < 1e15),
  occurred_at timestamptz not null default clock_timestamp(),
  receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
  primary key (town_id, operation_id)
);
create index town_store_consumptions_pig_time on public.town_store_consumptions(town_id, pig_tracking_id, occurred_at desc);
alter table public.town_store_consumptions enable row level security;
revoke all on public.town_store_consumptions from public, anon, authenticated;
grant select on public.town_store_consumptions to authenticated;
create policy town_store_consumptions_owner_read on public.town_store_consumptions for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
comment on table public.town_store_consumptions is 'Append-only successful inventory uses. A consumed item decrements the resident bag and applies its configured profile boosts without a currency posting.';

create table public.town_grocery_restock_operations (
  town_id uuid not null references public.towns(id) on delete cascade,
  operation_id uuid not null,
  actor_id uuid references auth.users(id) on delete set null,
  shop_tracking_id uuid not null,
  sku text not null references public.grocery_product_definitions(sku),
  quantity integer not null check (quantity > 0),
  unit_cost_coins integer not null check (unit_cost_coins > 0),
  amount_coins bigint not null check (amount_coins > 0 and amount_coins = quantity::bigint * unit_cost_coins),
  shop_stock_after integer not null check (shop_stock_after > 0),
  expected_version integer not null check (expected_version > 0),
  result_version integer not null check (result_version > expected_version),
  simulation_time numeric check (simulation_time >= 0 and simulation_time < 1e15),
  occurred_at timestamptz not null default clock_timestamp(),
  receipt jsonb not null check (jsonb_typeof(receipt) = 'object'),
  primary key (town_id, operation_id)
);
create index town_grocery_restock_shop_time on public.town_grocery_restock_operations(town_id, shop_tracking_id, occurred_at desc);
alter table public.town_grocery_restock_operations enable row level security;
revoke all on public.town_grocery_restock_operations from public, anon, authenticated;
grant select on public.town_grocery_restock_operations to authenticated;
create policy town_grocery_restock_owner_read on public.town_grocery_restock_operations for select to authenticated
  using (town_id in (select t.id from public.towns t where t.player_id = (select auth.uid())));
comment on table public.town_grocery_restock_operations is 'Immutable wholesale grocery purchases to replenish the known vacancy of a tracked shop, linked to a balanced town wallet ledger transaction.';

alter table public.town_ledger_transactions drop constraint town_ledger_transactions_kind_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_kind_check
  check (kind in ('market_purchase','checkpoint_restore_adjustment','property_tax_payment','store_purchase','resident_wage','resident_reward','grocery_restock'));
alter table public.town_ledger_transactions drop constraint town_ledger_transactions_shape_check;
alter table public.town_ledger_transactions add constraint town_ledger_transactions_shape_check check (
  (kind = 'market_purchase' and product_code is not null and resource is not null and quantity is not null and amount is not null and actor_id is not null)
  or (kind = 'checkpoint_restore_adjustment' and product_code is null and resource is null and quantity is null and amount is null)
  or (kind in ('property_tax_payment','store_purchase','resident_wage','resident_reward','grocery_restock') and product_code is null and resource is null and quantity is null and amount is not null and actor_id is not null)
);

-- The checkpoint is the current authority. Explicit sparse grocery entries sync into existing
-- current inventory tables, including when a prior checkpoint is restored. Absent SKUs have
-- catalog default shop stock or zero resident bag quantity, so no 1,510-row materialization
-- per shop is required. Legacy rows are preserved until their original domain is reconciled.
create function pigcity_private.project_grocery_inventory() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.state -> 'storeV1' ? 'version' and new.state -> 'storeV1' -> 'version' is distinct from '1'::jsonb then return new; end if;
  with shops as (
    select lower(b.item ->> 'trackingId') as tracking_key, min(b.item ->> 'type') as building_type
    from pg_catalog.jsonb_array_elements(
      (case when pg_catalog.jsonb_typeof(new.state -> 'buildings') = 'array' then new.state -> 'buildings' else '[]'::jsonb end)
      || (case when pg_catalog.jsonb_typeof(new.state -> 'city') = 'array' then new.state -> 'city' else '[]'::jsonb end)
    ) b(item)
    where b.item ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    group by lower(b.item ->> 'trackingId') having count(*) = 1
  ), parsed as (
    select s.tracking_key::uuid as shop_id, d.sku, d.initial_stock,
      case when pg_catalog.jsonb_typeof(q.value) = 'number' then q.value::numeric end as quantity
    from pg_catalog.jsonb_each(case when pg_catalog.jsonb_typeof(new.state -> 'storeV1' -> 'shops') = 'object'
      then new.state -> 'storeV1' -> 'shops' else '{}'::jsonb end) p
    join shops s on s.tracking_key = p.key
    cross join lateral pg_catalog.jsonb_each(case when pg_catalog.jsonb_typeof(p.value) = 'object' then p.value else '{}'::jsonb end) q
    join public.grocery_product_definitions d on d.sku = q.key and s.building_type = any(d.shop_types)
    where new.state -> 'storeV1' -> 'version' = '1'::jsonb
  ), valid as materialized (
    select * from parsed where quantity between 0 and initial_stock and pg_catalog.trunc(quantity) = quantity
  ), upserted as (
    insert into public.town_store_inventory as current (town_id,shop_tracking_id,sku,quantity,capacity)
    select new.id, shop_id, sku, quantity::integer, initial_stock from valid
    on conflict (town_id,shop_tracking_id,sku) do update set quantity=excluded.quantity, capacity=excluded.capacity,
      updated_at=clock_timestamp() where (current.quantity,current.capacity) is distinct from (excluded.quantity,excluded.capacity)
  )
  delete from public.town_store_inventory i using public.grocery_product_definitions d
  where i.town_id = new.id and i.sku = d.sku
    and not exists (select 1 from valid v where v.shop_id = i.shop_tracking_id and v.sku = i.sku);

  with pigs as (
    select lower(p.item ->> 'trackingId') as tracking_key
    from pg_catalog.jsonb_array_elements(case when pg_catalog.jsonb_typeof(new.state -> 'pigs') = 'array'
      then new.state -> 'pigs' else '[]'::jsonb end) p(item)
    where p.item ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    group by lower(p.item ->> 'trackingId') having count(*) = 1
  ), parsed as (
    select p.tracking_key::uuid as pig_id, d.sku,
      case when pg_catalog.jsonb_typeof(q.value) = 'number' then q.value::numeric end as quantity
    from pg_catalog.jsonb_each(case when pg_catalog.jsonb_typeof(new.state -> 'storeV1' -> 'pigs') = 'object'
      then new.state -> 'storeV1' -> 'pigs' else '{}'::jsonb end) b
    join pigs p on p.tracking_key = b.key
    cross join lateral pg_catalog.jsonb_each(case when pg_catalog.jsonb_typeof(b.value) = 'object' then b.value else '{}'::jsonb end) q
    join public.grocery_product_definitions d on d.sku = q.key
    where new.state -> 'storeV1' -> 'version' = '1'::jsonb
  ), valid as materialized (
    select * from parsed where quantity between 0 and 2147483647 and pg_catalog.trunc(quantity) = quantity
  ), upserted as (
    insert into public.town_resident_inventory as current (town_id,pig_tracking_id,sku,quantity)
    select new.id, pig_id, sku, quantity::integer from valid
    on conflict (town_id,pig_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp()
      where current.quantity is distinct from excluded.quantity
  )
  delete from public.town_resident_inventory i using public.grocery_product_definitions d
  where i.town_id = new.id and i.sku = d.sku
    and not exists (select 1 from valid v where v.pig_id = i.pig_tracking_id and v.sku = i.sku);
  return new;
end;
$$;
revoke all on function pigcity_private.project_grocery_inventory() from public, anon, authenticated;
create trigger towns_project_grocery_inventory_insert after insert on public.towns
  for each row execute function pigcity_private.project_grocery_inventory();
create trigger towns_project_grocery_inventory_update after update of state on public.towns
  for each row when (old.state -> 'storeV1' is distinct from new.state -> 'storeV1'
    or old.state -> 'pigs' is distinct from new.state -> 'pigs'
    or old.state -> 'buildings' is distinct from new.state -> 'buildings'
    or old.state -> 'city' is distinct from new.state -> 'city')
  execute function pigcity_private.project_grocery_inventory();

-- Shared private helpers validate the checkpoint before transactional operations. Missing
-- older store blocks gain required containers without replacing existing valid data.
create function pigcity_private.store_checkpoint_number(p_value jsonb,p_default numeric,p_min numeric,p_max numeric,p_integer boolean)
returns numeric language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if p_value is null or p_value = 'null'::jsonb then return p_default; end if;
  if pg_catalog.jsonb_typeof(p_value) <> 'number' then raise exception 'invalid_save: invalid store quantity or profile value'; end if;
  v := p_value::numeric;
  if v < p_min or v > p_max or (p_integer and v <> pg_catalog.trunc(v)) then
    raise exception 'invalid_save: store quantity or profile value outside its supported range';
  end if;
  return v;
end;
$$;
create function pigcity_private.store_checkpoint(p_state jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v jsonb := p_state -> 'storeV1';
begin
  if pg_catalog.jsonb_typeof(p_state) is distinct from 'object' then raise exception 'invalid_save: invalid town checkpoint'; end if;
  if v is null or v = 'null'::jsonb then v := '{}'::jsonb; end if;
  if pg_catalog.jsonb_typeof(v) <> 'object' or (v ? 'version' and v -> 'version' is distinct from '1'::jsonb)
    or (v ? 'shops' and pg_catalog.jsonb_typeof(v -> 'shops') is distinct from 'object')
    or (v ? 'pigs' and pg_catalog.jsonb_typeof(v -> 'pigs') is distinct from 'object')
    or (v ? 'moves' and pg_catalog.jsonb_typeof(v -> 'moves') is distinct from 'array')
  then raise exception 'invalid_save: invalid or unsupported store checkpoint'; end if;
  return pg_catalog.jsonb_set(p_state,'{storeV1}',
    '{"version":1,"shops":{},"pigs":{},"moves":[]}'::jsonb || v,true);
end;
$$;
create function pigcity_private.store_append_move(p_state jsonb,p_move jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select pg_catalog.jsonb_set(p_state,'{storeV1,moves}',
    coalesce((select pg_catalog.jsonb_agg(m.item order by m.ordinal) from (
      select item, ordinal from pg_catalog.jsonb_array_elements(p_state -> 'storeV1' -> 'moves') with ordinality a(item,ordinal)
      order by ordinal desc limit 199
    ) m),'[]'::jsonb) || pg_catalog.jsonb_build_array(p_move),true);
$$;
create function pigcity_private.store_shop_type(p_state jsonb,p_shop_tracking_id uuid) returns text
language plpgsql immutable set search_path = '' as $$
declare v_type text; v_count integer;
begin
  select min(b.item ->> 'type'), count(*) into v_type,v_count
  from pg_catalog.jsonb_array_elements(
    (case when pg_catalog.jsonb_typeof(p_state->'buildings')='array' then p_state->'buildings' else '[]'::jsonb end)
    || (case when pg_catalog.jsonb_typeof(p_state->'city')='array' then p_state->'city' else '[]'::jsonb end)
  ) b(item) where lower(b.item->>'trackingId')=p_shop_tracking_id::text;
  if v_count <> 1 or v_type is null then raise exception 'invalid_shop: shop does not have a unique tracked identity in this town'; end if;
  return v_type;
end;
$$;
create function pigcity_private.store_pig_key(p_state jsonb,p_pig_tracking_id uuid) returns text
language plpgsql immutable set search_path = '' as $$
declare v_pig jsonb; v_pigs jsonb; v_number numeric; v_count integer;
begin
  v_pigs := case when pg_catalog.jsonb_typeof(p_state->'pigs')='array' then p_state->'pigs' else '[]'::jsonb end;
  select count(*) into v_count from pg_catalog.jsonb_array_elements(v_pigs) p(item)
    where lower(p.item->>'trackingId')=p_pig_tracking_id::text;
  if v_count <> 1 then raise exception 'invalid_resident: pig does not have a unique tracked identity in this town'; end if;
  select p.item into v_pig from pg_catalog.jsonb_array_elements(v_pigs) p(item)
    where lower(p.item->>'trackingId')=p_pig_tracking_id::text;
  v_number := pigcity_private.store_checkpoint_number(v_pig->'id',null,0,9007199254740991,true);
  if v_number is null or (select count(*) from pg_catalog.jsonb_array_elements(v_pigs) p(item) where p.item->'id'=pg_catalog.to_jsonb(v_number)) <> 1
  then raise exception 'invalid_resident: pig does not have a unique numeric identity in this town'; end if;
  return v_number::bigint::text;
end;
$$;
revoke all on function pigcity_private.store_checkpoint_number(jsonb,numeric,numeric,numeric,boolean),
  pigcity_private.store_checkpoint(jsonb), pigcity_private.store_append_move(jsonb,jsonb),
  pigcity_private.store_shop_type(jsonb,uuid), pigcity_private.store_pig_key(jsonb,uuid)
  from public, anon, authenticated;

-- All RPCs lock the owned town first, making checkpoint writes and operation lookups atomic.
-- A shared wallet balance, when initialized, takes precedence over its local profile mirror.
create or replace function public.purchase_town_store_product(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_shop_tracking_id uuid,p_sku text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_store_operations%rowtype;
  v_product pigcity_private.store_product_catalog%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_grocery boolean;
  v_shop_type text;
  v_pig_key text;
  v_profile jsonb;
  v_profile_coins numeric;
  v_meals numeric;
  v_joy numeric;
  v_water numeric;
  v_shop_stock integer;
  v_bag_quantity integer;
  v_result_version integer;
  v_transaction_id uuid := gen_random_uuid();
  v_account_code text;
  v_state jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to buy store products'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_pig_tracking_id is null or p_shop_tracking_id is null or p_sku is null or length(p_sku) not between 1 and 40
    or (p_simulation_time is not null and not (p_simulation_time >= 0 and p_simulation_time < 1e15))
  then raise exception 'invalid_store_purchase: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_store_operations where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.shop_tracking_id is distinct from p_shop_tracking_id or v_prior.sku is distinct from p_sku
      or v_prior.expected_version <> p_expected_version
      or (v_prior.receipt ? 'profile_coins_after' and p_simulation_time is distinct from (
        select simulation_time from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id))
    then raise exception 'idempotency_conflict: operation ID was used with a different purchase'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version <> p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  select * into v_product from pigcity_private.store_product_catalog where sku=p_sku and active;
  if not found then raise exception 'invalid_product: store product is unavailable'; end if;
  v_grocery := exists(select 1 from public.grocery_product_definitions where sku=p_sku);
  v_shop_type := pigcity_private.store_shop_type(v_town.state,p_shop_tracking_id);
  if not (v_shop_type = any(v_product.shop_types)) then raise exception 'invalid_shop: product is not sold at this building'; end if;
  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_profile := v_town.state -> 'pigLife' -> 'residents' -> v_pig_key;
  if v_profile is not null and pg_catalog.jsonb_typeof(v_profile) <> 'object' then raise exception 'invalid_save: invalid resident profile'; end if;
  v_profile_coins := pigcity_private.store_checkpoint_number(v_profile->'coins',0,0,9007199254740991,false);
  select * into v_wallet from public.town_resident_wallets where town_id=p_town_id and pig_tracking_id=p_pig_tracking_id for update;
  if found then
    if v_profile_coins is distinct from pigcity_private.store_checkpoint_number(pg_catalog.to_jsonb(v_wallet.balance_coins),0,0,9007199254740991,false)
    then raise exception 'wallet_conflict: checkpoint profile and resident wallet disagree'; end if;
  end if;
  if v_profile_coins < v_product.price_coins then raise exception 'insufficient_funds: resident has not enough personal coins'; end if;
  v_meals := pigcity_private.store_checkpoint_number(v_profile->'meals',85,0,100,false);
  v_joy := pigcity_private.store_checkpoint_number(v_profile->'joy',85,0,100,false);
  v_water := pigcity_private.store_checkpoint_number(v_profile->'water',85,0,100,false);
  v_state := pigcity_private.store_checkpoint(v_town.state);
  v_shop_stock := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'shops'->p_shop_tracking_id::text->p_sku,
    v_product.initial_stock,0,case when v_grocery then v_product.initial_stock else 2147483647 end,true)::integer;
  if v_shop_stock < 1 then raise exception 'sold_out: store has no product in stock'; end if;
  v_bag_quantity := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'pigs'->p_pig_tracking_id::text->p_sku,0,0,2147483646,true)::integer;
  if not v_grocery then
    v_meals := least(100,v_meals+v_product.meal_boost);
    v_joy := least(100,v_joy+v_product.joy_boost);
  end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','shops',p_shop_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_shop_stock-1),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','pigs',p_pig_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_bag_quantity+1),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'coins'],pg_catalog.to_jsonb(v_profile_coins-v_product.price_coins),true);
  if not v_grocery then
    v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'meals'],pg_catalog.to_jsonb(v_meals),true);
    v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'joy'],pg_catalog.to_jsonb(v_joy),true);
  end if;
  v_state := pigcity_private.store_append_move(v_state,pg_catalog.jsonb_build_object('id',p_operation_id,'sku',p_sku,'quantity',1,
    'from',p_shop_tracking_id,'to',p_pig_tracking_id,'amount',v_product.price_coins));
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    v_town.coins,v_town.device,'autosave'::public.save_reason);
  insert into public.town_resident_wallets(town_id,pig_tracking_id,opening_balance_coins,balance_coins)
  values(p_town_id,p_pig_tracking_id,v_profile_coins,v_profile_coins-v_product.price_coins)
  on conflict(town_id,pig_tracking_id) do update set balance_coins=excluded.balance_coins,updated_at=clock_timestamp();
  if not v_grocery then
    insert into public.town_store_inventory(town_id,shop_tracking_id,sku,quantity,capacity)
    values(p_town_id,p_shop_tracking_id,p_sku,v_shop_stock-1,v_product.initial_stock)
    on conflict(town_id,shop_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
    insert into public.town_resident_inventory(town_id,pig_tracking_id,sku,quantity)
    values(p_town_id,p_pig_tracking_id,p_sku,v_bag_quantity+1)
    on conflict(town_id,pig_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
  end if;
  v_account_code := 'resident_'||replace(p_pig_tracking_id::text,'-','_');
  insert into pigcity_private.economy_account_definitions(account_code,owner_kind,currency_code,active,description)
  values(v_account_code,'resident','coin',true,'Resident personal wallet for stable pig '||p_pig_tracking_id::text),
    ('store_revenue','system','coin',true,'Revenue received by the product store') on conflict(account_code) do nothing;
  insert into public.town_accounts(town_id,account_code,owner_kind,owner_key,currency_code)
  values(p_town_id,v_account_code,'resident',p_pig_tracking_id::text,'coin'),
    (p_town_id,'store_revenue','system','store_revenue','coin') on conflict(town_id,account_code) do nothing;
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'transaction_id',v_transaction_id,'operation_id',p_operation_id,
    'pig_tracking_id',p_pig_tracking_id,'shop_tracking_id',p_shop_tracking_id,'sku',p_sku,'quantity',1,'amount',v_product.price_coins,
    'shop_stock_after',v_shop_stock-1,'bag_quantity_after',v_bag_quantity+1,'profile_coins_after',v_profile_coins-v_product.price_coins,
    'profile_meals_after',v_meals,'profile_joy_after',v_joy,'profile_water_after',v_water,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,amount,ruleset_version,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,v_transaction_id,p_operation_id,v_actor,'store_purchase',v_product.price_coins,1,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
  values(p_town_id,v_transaction_id,1,v_account_code,-v_product.price_coins),(p_town_id,v_transaction_id,2,'store_revenue',v_product.price_coins);
  insert into public.town_store_operations(town_id,operation_id,actor_id,pig_tracking_id,shop_tracking_id,sku,quantity,amount_coins,expected_version,result_version,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_shop_tracking_id,p_sku,1,v_product.price_coins,p_expected_version,v_result_version,v_receipt);
  return v_receipt;
end;
$$;

create function public.consume_town_store_product(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_pig_tracking_id uuid,
  p_sku text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_store_consumptions%rowtype;
  v_product pigcity_private.store_product_catalog%rowtype;
  v_grocery public.grocery_product_definitions%rowtype;
  v_wallet public.town_resident_wallets%rowtype;
  v_pig_key text;
  v_profile jsonb;
  v_coins numeric;
  v_meals numeric;
  v_joy numeric;
  v_water numeric;
  v_meal_boost integer;
  v_joy_boost integer;
  v_water_boost integer;
  v_bag_quantity integer;
  v_result_version integer;
  v_state jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to use store products'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_pig_tracking_id is null or p_sku is null or length(p_sku) not between 1 and 40
    or (p_simulation_time is not null and not(p_simulation_time >= 0 and p_simulation_time < 1e15))
  then raise exception 'invalid_store_consumption: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.pig_tracking_id is distinct from p_pig_tracking_id
      or v_prior.sku is distinct from p_sku or v_prior.expected_version <> p_expected_version
      or v_prior.simulation_time is distinct from p_simulation_time
    then raise exception 'idempotency_conflict: operation ID was used with a different consumption'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_operations where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version <> p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  select * into v_product from pigcity_private.store_product_catalog where sku=p_sku and active;
  if not found then raise exception 'invalid_product: store product is unavailable'; end if;
  select * into v_grocery from public.grocery_product_definitions where sku=p_sku;
  if found then
    v_meal_boost := v_grocery.meal_boost; v_joy_boost := v_grocery.joy_boost; v_water_boost := v_grocery.water_boost;
  else
    if v_product.meal_boost < 1 then raise exception 'invalid_product: this legacy item is not consumable'; end if;
    v_meal_boost := v_product.meal_boost; v_joy_boost := 3; v_water_boost := 0;
  end if;
  v_pig_key := pigcity_private.store_pig_key(v_town.state,p_pig_tracking_id);
  v_profile := v_town.state->'pigLife'->'residents'->v_pig_key;
  if v_profile is not null and pg_catalog.jsonb_typeof(v_profile) <> 'object' then raise exception 'invalid_save: invalid resident profile'; end if;
  v_coins := pigcity_private.store_checkpoint_number(v_profile->'coins',0,0,9007199254740991,false);
  select * into v_wallet from public.town_resident_wallets where town_id=p_town_id and pig_tracking_id=p_pig_tracking_id for update;
  if found and v_coins is distinct from pigcity_private.store_checkpoint_number(pg_catalog.to_jsonb(v_wallet.balance_coins),0,0,9007199254740991,false)
  then raise exception 'wallet_conflict: checkpoint profile and resident wallet disagree'; end if;
  v_meals := least(100,pigcity_private.store_checkpoint_number(v_profile->'meals',85,0,100,false)+v_meal_boost);
  v_joy := least(100,pigcity_private.store_checkpoint_number(v_profile->'joy',85,0,100,false)+v_joy_boost);
  v_water := least(100,pigcity_private.store_checkpoint_number(v_profile->'water',85,0,100,false)+v_water_boost);
  v_state := pigcity_private.store_checkpoint(v_town.state);
  v_bag_quantity := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'pigs'->p_pig_tracking_id::text->p_sku,0,0,2147483647,true)::integer;
  if v_bag_quantity < 1 then raise exception 'empty_inventory: resident does not own the product'; end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','pigs',p_pig_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_bag_quantity-1),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'coins'],pg_catalog.to_jsonb(v_coins),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'meals'],pg_catalog.to_jsonb(v_meals),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'joy'],pg_catalog.to_jsonb(v_joy),true);
  v_state := pigcity_private.jsonb_set_path(v_state,array['pigLife','residents',v_pig_key,'water'],pg_catalog.to_jsonb(v_water),true);
  v_state := pigcity_private.store_append_move(v_state,pg_catalog.jsonb_build_object('id',p_operation_id,'kind','consumption','sku',p_sku,
    'quantity',1,'from',p_pig_tracking_id,'to','consumed','amount',0));
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    v_town.coins,v_town.device,'autosave'::public.save_reason);
  if v_grocery.sku is null then
    insert into public.town_resident_inventory(town_id,pig_tracking_id,sku,quantity)
    values(p_town_id,p_pig_tracking_id,p_sku,v_bag_quantity-1)
    on conflict(town_id,pig_tracking_id,sku) do update set quantity=excluded.quantity,updated_at=clock_timestamp();
  end if;
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'operation_id',p_operation_id,'pig_tracking_id',p_pig_tracking_id,
    'sku',p_sku,'quantity',1,'bag_quantity_after',v_bag_quantity-1,'profile_coins_after',v_coins,
    'profile_meals_after',v_meals,'profile_joy_after',v_joy,'profile_water_after',v_water,
    'meal_boost',v_meal_boost,'joy_boost',v_joy_boost,'water_boost',v_water_boost,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_store_consumptions(town_id,operation_id,actor_id,pig_tracking_id,sku,quantity,bag_quantity_after,
    meal_boost,joy_boost,water_boost,profile_meals_after,profile_joy_after,profile_water_after,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,p_operation_id,v_actor,p_pig_tracking_id,p_sku,1,v_bag_quantity-1,v_meal_boost,v_joy_boost,v_water_boost,
    v_meals,v_joy,v_water,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  return v_receipt;
end;
$$;

create function public.restock_town_grocery_product(
  p_town_id uuid,p_expected_version integer,p_operation_id uuid,p_shop_tracking_id uuid,
  p_sku text,p_simulation_time numeric default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_town public.towns%rowtype;
  v_prior public.town_grocery_restock_operations%rowtype;
  v_product public.grocery_product_definitions%rowtype;
  v_shop_type text;
  v_stock integer;
  v_quantity integer;
  v_cost bigint;
  v_coins numeric;
  v_result_version integer;
  v_transaction_id uuid := gen_random_uuid();
  v_state jsonb;
  v_receipt jsonb;
begin
  if v_actor is null then raise exception 'unauthenticated: sign in to restock groceries'; end if;
  if p_town_id is null or p_expected_version is null or p_expected_version < 1 or p_operation_id is null
    or p_shop_tracking_id is null or p_sku is null or length(p_sku) not between 1 and 40
    or (p_simulation_time is not null and not(p_simulation_time >= 0 and p_simulation_time < 1e15))
  then raise exception 'invalid_grocery_restock: request fields are invalid'; end if;
  select * into v_town from public.towns where id=p_town_id and player_id=v_actor for update;
  if not found then raise exception 'not_found: town is unavailable'; end if;
  select * into v_prior from public.town_grocery_restock_operations where town_id=p_town_id and operation_id=p_operation_id;
  if found then
    if v_prior.actor_id is distinct from v_actor or v_prior.shop_tracking_id is distinct from p_shop_tracking_id
      or v_prior.sku is distinct from p_sku or v_prior.expected_version <> p_expected_version
      or v_prior.simulation_time is distinct from p_simulation_time
    then raise exception 'idempotency_conflict: operation ID was used with a different restock'; end if;
    return v_prior.receipt || pg_catalog.jsonb_build_object('replayed',true);
  end if;
  if exists(select 1 from public.town_ledger_transactions where town_id=p_town_id and operation_id=p_operation_id)
    or exists(select 1 from public.town_store_consumptions where town_id=p_town_id and operation_id=p_operation_id)
  then raise exception 'idempotency_conflict: operation ID was used by another operation'; end if;
  if v_town.version <> p_expected_version then raise exception 'conflict: town was saved by another device'; end if;
  select * into v_product from public.grocery_product_definitions where sku=p_sku;
  if not found then raise exception 'invalid_product: grocery product is unavailable'; end if;
  v_shop_type := pigcity_private.store_shop_type(v_town.state,p_shop_tracking_id);
  if not (v_shop_type = any(v_product.shop_types)) then raise exception 'invalid_shop: product is not sold at this building'; end if;
  v_state := pigcity_private.store_checkpoint(v_town.state);
  v_stock := pigcity_private.store_checkpoint_number(v_state->'storeV1'->'shops'->p_shop_tracking_id::text->p_sku,v_product.initial_stock,0,v_product.initial_stock,true)::integer;
  v_quantity := v_product.initial_stock-v_stock;
  if v_quantity < 1 then raise exception 'stock_full: grocery product is already at capacity'; end if;
  v_cost := v_quantity::bigint*v_product.unit_cost_coins;
  v_coins := pigcity_private.store_checkpoint_number(v_state->'coins',v_town.coins,0,9007199254740991,false);
  if v_coins < v_cost then raise exception 'insufficient_funds: town has not enough coins to restock'; end if;
  v_state := pigcity_private.jsonb_set_path(v_state,array['storeV1','shops',p_shop_tracking_id::text,p_sku],pg_catalog.to_jsonb(v_product.initial_stock),true);
  v_state := pg_catalog.jsonb_set(v_state,'{coins}',pg_catalog.to_jsonb(v_coins-v_cost),true);
  v_state := pigcity_private.store_append_move(v_state,pg_catalog.jsonb_build_object('id',p_operation_id,'kind','restock','sku',p_sku,
    'quantity',v_quantity,'from','supplier','to',p_shop_tracking_id,'amount',v_cost));
  v_result_version := public.save_town(p_town_id,p_expected_version,v_state,v_town.name,v_town.pig_count,v_town.building_count,
    least(2147483647,round(v_coins-v_cost))::integer,v_town.device,'autosave'::public.save_reason);
  v_receipt := pg_catalog.jsonb_build_object('town_id',p_town_id,'transaction_id',v_transaction_id,'operation_id',p_operation_id,
    'shop_tracking_id',p_shop_tracking_id,'sku',p_sku,'quantity',v_quantity,'amount',v_cost,'unit_cost',v_product.unit_cost_coins,
    'shop_stock_after',v_product.initial_stock,'town_coins_after',v_coins-v_cost,
    'expected_version',p_expected_version,'result_version',v_result_version,'replayed',false);
  insert into public.town_ledger_transactions(town_id,transaction_id,operation_id,actor_id,kind,amount,ruleset_version,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,v_transaction_id,p_operation_id,v_actor,'grocery_restock',v_cost,1,p_expected_version,v_result_version,p_simulation_time,v_receipt);
  insert into public.town_ledger_entries(town_id,transaction_id,line_number,account_code,amount)
  values(p_town_id,v_transaction_id,1,'town_wallet',-v_cost),(p_town_id,v_transaction_id,2,'market_supplier',v_cost);
  insert into public.town_grocery_restock_operations(town_id,operation_id,actor_id,shop_tracking_id,sku,quantity,unit_cost_coins,amount_coins,
    shop_stock_after,expected_version,result_version,simulation_time,receipt)
  values(p_town_id,p_operation_id,v_actor,p_shop_tracking_id,p_sku,v_quantity,v_product.unit_cost_coins,v_cost,v_product.initial_stock,
    p_expected_version,v_result_version,p_simulation_time,v_receipt);
  return v_receipt;
end;
$$;

revoke all on function public.purchase_town_store_product(uuid,integer,uuid,uuid,uuid,text,numeric),
  public.consume_town_store_product(uuid,integer,uuid,uuid,text,numeric),
  public.restock_town_grocery_product(uuid,integer,uuid,uuid,text,numeric) from public, anon, authenticated;
grant execute on function public.purchase_town_store_product(uuid,integer,uuid,uuid,uuid,text,numeric),
  public.consume_town_store_product(uuid,integer,uuid,uuid,text,numeric),
  public.restock_town_grocery_product(uuid,integer,uuid,uuid,text,numeric) to authenticated;

-- Public sharing returns a redacted copy of any historical snapshot. Keep the mail
-- redaction unchanged and also omit resident bags, stock quantities and store movements.
create or replace function public.get_shared_city(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name text;
  v_state jsonb;
  v_created_at timestamptz;
  v_path text[];
  v_private_key text;
  v_items jsonb;
  v_redacted jsonb;
begin
  select s.name, s.state, s.created_at into v_name, v_state, v_created_at
  from public.city_shares s where s.id = p_id;
  if not found then return null; end if;

  if jsonb_typeof(v_state) = 'object' then
    v_state := v_state - 'postV1' - 'storeV1';
    if jsonb_typeof(v_state -> 'park') not in ('object', 'null') then
      v_state := jsonb_set(v_state, '{park}', 'null'::jsonb, false);
    end if;
    for v_path, v_private_key in
      select * from (values
        (array['pigs'], 'mailRun'),
        (array['buildings'], 'post'),
        (array['city'], 'post'),
        (array['park', 'rides'], 'post')
      ) as paths(path, private_key)
    loop
      v_items := v_state #> v_path;
      if jsonb_typeof(v_items) = 'array' then
        select coalesce(jsonb_agg(
          case jsonb_typeof(item)
            when 'object' then item - v_private_key
            when 'array' then 'null'::jsonb
            else item
          end order by position), '[]'::jsonb)
        into v_redacted
        from jsonb_array_elements(v_items) with ordinality as entries(item, position);
        v_state := jsonb_set(v_state, v_path, v_redacted, false);
      elsif jsonb_typeof(v_items) <> 'null' then
        -- An object or scalar where a list belongs cannot represent a valid town collection.
        v_state := jsonb_set(v_state, v_path, 'null'::jsonb, false);
      end if;
    end loop;
  else
    -- A valid share is an object. An arbitrary JSON array could contain a private mail block.
    v_state := 'null'::jsonb;
  end if;

  return jsonb_build_object('name', v_name, 'state', v_state, 'created_at', v_created_at);
end;
$$;

revoke all on function public.get_shared_city(uuid) from public, anon, authenticated;
grant execute on function public.get_shared_city(uuid) to anon, authenticated;
comment on function public.get_shared_city(uuid) is 'Public lookup of one UUID-addressed read-only city snapshot, with owner-private mail, office state and store inventory removed from the returned copy.';
