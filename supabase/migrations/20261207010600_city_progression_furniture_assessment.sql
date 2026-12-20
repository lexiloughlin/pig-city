-- City Development Pathway: the Level 7 objective "Place 6 pieces of furniture" is not held against a town
-- that existed before the pathway when it is first placed.
--
-- Found while testing sync_city_progression against the existing production towns (in a transaction that was
-- rolled back): a 24-resident town with a Town Hall, 121 furniture items and every other lasting objective of
-- Levels 1 to 10 met would have been placed at Level 6, because its hand-placed furniture counter
-- (state.stats.furn) reads 4. Older saves cannot tell hand-placed furniture from the starter set, so the
-- counter is not a fair measure of a town that predates the pathway. New and Campaign towns still have to
-- meet the objective to complete Level 7.
--
-- 20261207010200 was applied to production with this row's flag set to true and no town had synced yet. The
-- checked-in 20261207010200 is regenerated from assets/js/city-progression.js and already carries false, so
-- on a fresh database this update changes nothing.
update public.city_level_requirements
set counts_for_assessment = false
where requirement_key = 'L7.5' and counts_for_assessment;

comment on column public.city_level_requirements.counts_for_assessment is
  'False when the objective is not held against a town that existed before the pathway at first placement: momentary conditions (happiness, employment rate, coverage), town requests, and counters that older saves did not keep reliably (hand-placed furniture).';
