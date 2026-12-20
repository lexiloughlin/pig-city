-- Lexi founder's optional home: read-only authored definitions and checkpoint projections.
-- The normal town checkpoint and gameplay event journal remain the only gameplay write paths.
create table public.founder_home_presets (
  preset_code text primary key references public.character_presets(code),
  building_type text not null unique check (building_type ~ '^[a-z][a-z0-9-]{0,79}$'),
  display_name text not null check (btrim(display_name) <> ''),
  capacity smallint not null check (capacity = 1),
  template_revision smallint not null check (template_revision > 0),
  grant_cost_coins integer not null check (grant_cost_coins = 0),
  created_at timestamptz not null default now()
);
alter table public.founder_home_presets enable row level security;
revoke all on public.founder_home_presets from public, anon, authenticated;
grant select on public.founder_home_presets to anon, authenticated;
create policy founder_home_presets_read on public.founder_home_presets for select to anon, authenticated using (true);
insert into public.founder_home_presets (preset_code, building_type, display_name, capacity, template_revision, grant_cost_coins)
values ('lexi_founder_v1', 'lexi-cottage', 'Lexi''s Cottage', 1, 1, 0);

insert into public.furniture_definitions (furniture_key, display_name, category, placement_layer, tile_width, tile_depth, price_coins, comfort) values
  ('lexi-grand-piano', 'Ivory grand piano', 'floor', 'floor', 3, 2, 85, 4),
  ('lexi-office-desk', 'Pink office desk with laptop, planner & coffee', 'floor', 'floor', 3, 1, 54, 4),
  ('lexi-easel', 'Painting easel & flowers', 'floor', 'floor', 1, 1, 26, 3),
  ('lexi-art-cart', 'Artist supply cart', 'floor', 'floor', 1, 1, 22, 2),
  ('lexi-closet', 'Walk-in wardrobe with pearl handbag', 'bed', 'floor', 2, 1, 48, 3),
  ('lexi-vanity', 'Makeup vanity with gold bracelets', 'bed', 'floor', 2, 1, 42, 4),
  ('lexi-reading-nook', 'Bible & cream reading chair', 'floor', 'floor', 2, 1, 34, 4),
  ('lexi-nightstand', 'Pink phone & strawberry water bottle', 'bed', 'floor', 1, 1, 20, 2),
  ('lexi-hydrangeas', 'Pink hydrangea balcony planter', 'floor', 'floor', 3, 1, 28, 3),
  ('lexi-portrait-mochi', 'Mochi portrait', 'wall', 'wall', 1, 1, 16, 2),
  ('lexi-portrait-poki', 'Poki portrait', 'wall', 'wall', 1, 1, 16, 2),
  ('lexi-portrait-miso', 'Miso portrait', 'wall', 'wall', 1, 1, 16, 2),
  ('lexi-portrait-toki', 'Toki portrait', 'wall', 'wall', 1, 1, 16, 2);

insert into public.furniture_artwork (furniture_key, variant_key, revision, sprite_path, render_width, anchor_y) values
  ('lexi-grand-piano', 'default', 1, 'assets/sprites/founder-cottage/lexi-grand-piano.png', 118, 0.94),
  ('lexi-office-desk', 'default', 1, 'assets/sprites/founder-cottage/lexi-office-desk.png', 118, 0.94),
  ('lexi-easel', 'default', 1, 'assets/sprites/founder-cottage/lexi-easel.png', 52, 0.94),
  ('lexi-art-cart', 'default', 1, 'assets/sprites/founder-cottage/lexi-art-cart.png', 46, 0.94),
  ('lexi-closet', 'default', 1, 'assets/sprites/founder-cottage/lexi-closet.png', 90, 0.94),
  ('lexi-vanity', 'default', 1, 'assets/sprites/founder-cottage/lexi-vanity.png', 88, 0.94),
  ('lexi-reading-nook', 'default', 1, 'assets/sprites/founder-cottage/lexi-reading-nook.png', 92, 0.94),
  ('lexi-nightstand', 'default', 1, 'assets/sprites/founder-cottage/lexi-nightstand.png', 48, 0.94),
  ('lexi-hydrangeas', 'default', 1, 'assets/sprites/founder-cottage/lexi-hydrangeas.png', 106, 0.94);

insert into public.interior_templates (building_key, building_level, room_key, revision, coordinate_unit, grid_width, grid_height, navigation) values
  ('lexi-cottage', 1, 'Living Room', 1, 'tile', 6, 5, '{"origin_x":0,"origin_y":0,"style":{"wall":8,"floor":0,"trim":1,"rug":0}}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'tile', 6, 5, '{"origin_x":6,"origin_y":0,"style":{"wall":0,"floor":0,"trim":1}}'::jsonb),
  ('lexi-cottage', 1, 'Art Studio', 1, 'tile', 6, 5, '{"origin_x":12,"origin_y":0,"style":{"wall":8,"floor":0,"trim":1}}'::jsonb),
  ('lexi-cottage', 1, 'Bedroom', 1, 'tile', 6, 5, '{"origin_x":0,"origin_y":5,"style":{"wall":0,"floor":8,"trim":3}}'::jsonb),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'tile', 6, 5, '{"origin_x":6,"origin_y":5,"style":{"wall":8,"floor":2,"trim":1}}'::jsonb),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'tile', 6, 5, '{"origin_x":12,"origin_y":5,"style":{"wall":8,"floor":0,"trim":1}}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'tile', 6, 5, '{"origin_x":0,"origin_y":10,"style":{"wall":0,"floor":7}}'::jsonb),
  ('lexi-cottage', 1, 'Bathroom', 1, 'tile', 6, 5, '{"origin_x":6,"origin_y":10,"style":{"wall":8,"floor":1}}'::jsonb),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'tile', 6, 5, '{"origin_x":12,"origin_y":10,"style":{"wall":8,"floor":0}}'::jsonb);

insert into public.interior_template_furniture (building_key, building_level, room_key, revision, furniture_key) values
  ('lexi-cottage', 1, 'Living Room', 1, 'lexi-grand-piano'),
  ('lexi-cottage', 1, 'Living Room', 1, 'rose-sofa'),
  ('lexi-cottage', 1, 'Living Room', 1, 'blossom-coffee-table'),
  ('lexi-cottage', 1, 'Living Room', 1, 'paw-monstera'),
  ('lexi-cottage', 1, 'Living Room', 1, 'scalloped-rug'),
  ('lexi-cottage', 1, 'Living Room', 1, 'lexi-portrait-mochi'),
  ('lexi-cottage', 1, 'Living Room', 1, 'lexi-portrait-poki'),
  ('lexi-cottage', 1, 'Living Room', 1, 'lexi-portrait-miso'),
  ('lexi-cottage', 1, 'Living Room', 1, 'lexi-portrait-toki'),
  ('lexi-cottage', 1, 'Pink Office', 1, 'lexi-office-desk'),
  ('lexi-cottage', 1, 'Pink Office', 1, 'chair'),
  ('lexi-cottage', 1, 'Pink Office', 1, 'ivy-bookcase'),
  ('lexi-cottage', 1, 'Pink Office', 1, 'scalloped-rug'),
  ('lexi-cottage', 1, 'Pink Office', 1, 'lamp'),
  ('lexi-cottage', 1, 'Art Studio', 1, 'lexi-easel'),
  ('lexi-cottage', 1, 'Art Studio', 1, 'lexi-art-cart'),
  ('lexi-cottage', 1, 'Art Studio', 1, 'paw-monstera'),
  ('lexi-cottage', 1, 'Art Studio', 1, 'chair'),
  ('lexi-cottage', 1, 'Bedroom', 1, 'gingham-bed'),
  ('lexi-cottage', 1, 'Bedroom', 1, 'lexi-nightstand'),
  ('lexi-cottage', 1, 'Bedroom', 1, 'paw-monstera'),
  ('lexi-cottage', 1, 'Bedroom', 1, 'scalloped-rug'),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'lexi-closet'),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'paw-wardrobe'),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'lexi-vanity'),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'mirror'),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'lexi-reading-nook'),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'ivy-bookcase'),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'lamp'),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'scalloped-rug'),
  ('lexi-cottage', 1, 'Kitchen', 1, 'mint-fridge'),
  ('lexi-cottage', 1, 'Kitchen', 1, 'rose-range'),
  ('lexi-cottage', 1, 'Kitchen', 1, 'sink'),
  ('lexi-cottage', 1, 'Kitchen', 1, 'cafetable'),
  ('lexi-cottage', 1, 'Kitchen', 1, 'chair'),
  ('lexi-cottage', 1, 'Bathroom', 1, 'clawfoot-tub'),
  ('lexi-cottage', 1, 'Bathroom', 1, 'rose-vanity'),
  ('lexi-cottage', 1, 'Bathroom', 1, 'toilet'),
  ('lexi-cottage', 1, 'Bathroom', 1, 'cabinet'),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'lexi-hydrangeas'),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'cafetable'),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'chair'),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'paw-monstera');

insert into public.interior_template_slots (building_key, building_level, room_key, revision, slot_key, furniture_key, position_x, position_y, rotation, scale, layer, sort_order, render_options) values
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-1', 'lexi-grand-piano', 0, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-2', 'rose-sofa', 3, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-3', 'blossom-coffee-table', 4, 1, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-4', 'paw-monstera', 1, 3, 0, 1, 'floor', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-5', 'scalloped-rug', 3, 1, 0, 1, 'under', 5, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-6', 'lexi-portrait-mochi', 0, 2, 0, 1, 'wall', 6, '{"starter":true,"wall":"v"}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-7', 'lexi-portrait-poki', 0, 3, 0, 1, 'wall', 7, '{"starter":true,"wall":"v"}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-8', 'lexi-portrait-miso', 2, 0, 0, 1, 'wall', 8, '{"starter":true,"wall":"u"}'::jsonb),
  ('lexi-cottage', 1, 'Living Room', 1, 'starter-9', 'lexi-portrait-toki', 3, 0, 0, 1, 'wall', 9, '{"starter":true,"wall":"u"}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'starter-1', 'lexi-office-desk', 1, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'starter-2', 'chair', 2, 1, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'starter-3', 'ivy-bookcase', 5, 0, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'starter-4', 'scalloped-rug', 1, 1, 0, 1, 'under', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Pink Office', 1, 'starter-5', 'lamp', 4, 3, 0, 1, 'floor', 5, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Art Studio', 1, 'starter-1', 'lexi-easel', 1, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Art Studio', 1, 'starter-2', 'lexi-art-cart', 3, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Art Studio', 1, 'starter-3', 'paw-monstera', 5, 0, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Art Studio', 1, 'starter-4', 'chair', 4, 3, 0, 1, 'floor', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bedroom', 1, 'starter-1', 'gingham-bed', 0, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bedroom', 1, 'starter-2', 'lexi-nightstand', 3, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bedroom', 1, 'starter-3', 'paw-monstera', 5, 0, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bedroom', 1, 'starter-4', 'scalloped-rug', 0, 1, 0, 1, 'under', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'starter-1', 'lexi-closet', 0, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'starter-2', 'paw-wardrobe', 4, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'starter-3', 'lexi-vanity', 1, 3, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Vanity & Walk-in Closet', 1, 'starter-4', 'mirror', 4, 3, 0, 1, 'floor', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'starter-1', 'lexi-reading-nook', 3, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'starter-2', 'ivy-bookcase', 5, 3, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'starter-3', 'lamp', 1, 1, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bible Reading Nook', 1, 'starter-4', 'scalloped-rug', 3, 1, 0, 1, 'under', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'starter-1', 'mint-fridge', 0, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'starter-2', 'rose-range', 1, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'starter-3', 'sink', 3, 0, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'starter-4', 'cafetable', 4, 2, 0, 1, 'floor', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Kitchen', 1, 'starter-5', 'chair', 4, 3, 0, 1, 'floor', 5, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bathroom', 1, 'starter-1', 'clawfoot-tub', 0, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bathroom', 1, 'starter-2', 'rose-vanity', 4, 0, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bathroom', 1, 'starter-3', 'toilet', 4, 1, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Bathroom', 1, 'starter-4', 'cabinet', 1, 3, 0, 1, 'floor', 4, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'starter-1', 'lexi-hydrangeas', 3, 0, 0, 1, 'floor', 1, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'starter-2', 'cafetable', 1, 2, 0, 1, 'floor', 2, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'starter-3', 'chair', 1, 3, 0, 1, 'floor', 3, '{"starter":true}'::jsonb),
  ('lexi-cottage', 1, 'Flower Balcony', 1, 'starter-4', 'paw-monstera', 5, 3, 0, 1, 'floor', 4, '{"starter":true}'::jsonb);

-- Resolve the saved reservation against existing stable building and resident identities. The
-- cottage stays in the owner's history if the citizen departs. Invalid or untracked legacy data
-- is not assigned an invented identifier. The view writes no data and follows source RLS.
create view public.town_founder_homes with (security_invoker = true) as
with source as (
  select t.id as town_id, b.building, b.ordinal,
    case when b.building ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (b.building ->> 'trackingId')::uuid end as building_id,
    case when b.building -> 'lexiHome' ->> 'residentTrackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (b.building -> 'lexiHome' ->> 'residentTrackingId')::uuid end as resident_tracking_id,
    b.building -> 'lexiHome' ->> 'preset' as preset_code
  from public.towns t
  cross join lateral jsonb_array_elements(case when jsonb_typeof(t.state -> 'buildings') = 'array' then t.state -> 'buildings' else '[]'::jsonb end)
    with ordinality as b(building, ordinal)
  where b.building ->> 'type' = 'lexi-cottage' and b.building -> 'lexiHome' -> 'version' = '1'::jsonb
), homes as (
  select distinct on (town_id, building_id) * from source
  where building_id is not null and resident_tracking_id is not null
  order by town_id, building_id, ordinal
)
select h.town_id, h.building_id, h.resident_tracking_id, c.citizen_id, h.preset_code,
  b.map, b.x, b.y, b.level, p.capacity,
  case when jsonb_typeof(h.building -> 'house' -> 'items') = 'array'
    then jsonb_array_length(h.building -> 'house' -> 'items') end as furniture_count,
  b.created_at as projected_at, b.updated_at as projection_updated_at
from homes h
join public.town_buildings b on b.town_id = h.town_id and b.tracking_id = h.building_id and b.map = 'home' and b.building_type = 'lexi-cottage'
join public.founder_home_presets p on p.preset_code = h.preset_code
left join lateral (
  select min(tc.citizen_id) as citizen_id from public.town_citizens tc
  where tc.town_id = h.town_id and tc.tracking_id = h.resident_tracking_id having count(*) = 1
) c on true;
revoke all on public.town_founder_homes from public, anon, authenticated;
grant select on public.town_founder_homes to authenticated;

create view public.gameplay_founder_home_history with (security_invoker = true) as
select e.player_id, e.town_id, e.entity_id as resident_tracking_id, e.event_id,
  e.kind, case when e.data ->> 'building_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (e.data ->> 'building_id')::uuid end as building_id,
  e.data ->> 'preset' as preset_code, e.data ->> 'activity' as activity,
  e.game_day, e.game_time, e.occurred_at, e.data
from public.gameplay_events e
where e.kind in ('founder_home_granted', 'founder_home_activity')
  and e.entity_id ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  and e.data ->> 'building_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
revoke all on public.gameplay_founder_home_history from public, anon, authenticated;
grant select on public.gameplay_founder_home_history to authenticated;
comment on view public.town_founder_homes is 'Owner-scoped current checkpoint reservation linked to a stable tracked building and optional current citizen. The town save remains authoritative.';
comment on view public.gameplay_founder_home_history is 'Append-only owner-scoped observations of cottage grants and home activities, not a financial ledger.';
