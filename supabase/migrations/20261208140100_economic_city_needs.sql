-- Economic city needs: employment rate and business diversity.
--
-- As a town grows, two new service needs emerge:
-- 1. Employment Opportunity: ratio of available jobs to working-age residents
-- 2. Business Diversity: minimum number of different business types
--
-- These scale with population and add unhappiness if unmet. They complement the
-- infrastructure needs (hay, water, housing, etc.) that already exist.
--
-- Gameplay: when these needs become unmet, residents show lower happiness and
-- a toast notifies the player. The Mayor dashboard displays these like all other needs.

alter table public.city_need_definitions
  drop constraint city_need_definitions_building_types_check,
  add constraint city_need_definitions_building_types_check
    check (cardinality(building_types) between 1 and 40),
  drop constraint city_need_definitions_measure_check,
  add constraint city_need_definitions_measure_check
    check (measure in ('buildings', 'housing_capacity', 'unique_types'));

insert into public.city_need_definitions
  (need_key, definition_version, name, icon, building_types, measure, starts_at_population, residents_per_unit, happiness_penalty, build_hint)
values
  ('employment', 1, 'Job Opportunities', '💼', 
    array['cafe', 'salon', 'toys', 'bank', 'office', 'factory', 'market', 'sushi', 'dealer', 'pcse', 'bbb', 'squealtopia',
          'store', 'library', 'school', 'police', 'fire', 'post', 'furniture', 'clothes', 
          'tokiramen', 'mochibakery', 'misomarket', 'wheekcoffee', 'bronsonbank', 'adamlaw',
          'diner', 'artstudio', 'artgallery', 'playarcade', 'haymill', 'roller'],
    'buildings', 5, 4, 0.03, 
    'Build more shops and offices. Each employs 2-6 pigs and helps the economy grow.'),
  
  ('business_diversity', 1, 'Business Diversity', '🏢',
    array['cafe', 'salon', 'toys', 'bank', 'office', 'factory', 'market', 'sushi', 'dealer', 'pcse', 'bbb',
          'store', 'library', 'school', 'police', 'fire', 'artstudio', 'artgallery'],
    'unique_types', 10, 3, 0.02,
    'Build different kinds of businesses. A diverse economy is resilient and keeps residents engaged.');

comment on column public.city_need_definitions.measure is 
  'Measure: "buildings" = count weighted by level; "unique_types" = count of distinct building types with >0 count.';
