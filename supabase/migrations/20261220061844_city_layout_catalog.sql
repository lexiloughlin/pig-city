-- Versioned island starter blueprints and read-side reports. The accepted town checkpoint
-- remains the only current-state writer; gameplay_events retains observed construction history.
create table public.city_layout_definitions (
  design_code text not null check (design_code ~ '^[a-z][a-z0-9_]{2,63}$'),
  design_version integer not null check (design_version > 0),
  display_name text not null check (length(display_name) between 1 and 80),
  summary text not null check (length(summary) between 1 and 500),
  theme text not null check (theme ~ '^[a-z][a-z0-9_]{2,63}$'),
  layout_character text not null check (layout_character ~ '^[a-z][a-z0-9_]{2,63}$'),
  zone text not null check (zone in ('res', 'com', 'down')),
  icon text not null check (length(icon) between 1 and 20),
  width smallint not null check (width between 5 and 24),
  height smallint not null check (height between 5 and 24),
  map text not null check (map in ('home', 'city')),
  blueprint jsonb not null check (
    jsonb_typeof(blueprint) = 'object'
    and jsonb_typeof(blueprint -> 'roads') is not distinct from 'array'
    and jsonb_typeof(blueprint -> 'paths') is not distinct from 'array'
    and jsonb_typeof(blueprint -> 'xwalks') is not distinct from 'array'
    and jsonb_typeof(blueprint -> 'items') is not distinct from 'array'
    and jsonb_typeof(blueprint -> 'spots') is not distinct from 'array'
    and jsonb_typeof(blueprint -> 'conns') is not distinct from 'array'
    and pg_column_size(blueprint) <= 100000
  ),
  created_at timestamptz not null default now(),
  primary key (design_code, design_version)
);

insert into public.city_layout_definitions
  (design_code, design_version, display_name, summary, theme, layout_character, zone, icon, width, height, map, blueprint) values
  ('rosewood_gardens', 1, 'Rosewood Gardens', 'A leafy garden-ring town with cottages, a flower-green centerpiece and local farms.', 'garden_ring', 'residential', 'res', '🌷', 14, 14, 'home', '{"roads":[[0,7,3,1],[3,3,8,1],[3,10,8,1],[3,4,1,6],[10,4,1,6]],"paths":[[0,2,14,1],[2,3,1,4],[2,8,1,3],[11,3,1,8],[0,6,2,1],[0,8,2,1],[0,11,14,1],[12,10,2,1],[4,4,6,1],[4,5,1,4],[9,5,1,4],[4,9,6,1],[6,5,1,1],[5,6,1,1],[7,6,2,1],[6,7,1,2],[7,8,1,1]],"xwalks":[[3,4],[3,6],[3,8],[6,3],[7,10],[10,6],[10,8]],"items":[["hay",0,1],["water",1,1],["garden",2,1],["hutch",3,0,0],["school",6,0],["hutch",9,0,1],["hutch",12,0,4],["tree",0,0],["flowers",5,0],["mailbox",5,1],["blossom",8,0],["flowers",8,1],["tree",11,1],["hospital",0,3],["cafe",1,5],["lantern",0,5],["library",1,9],["vet",0,10],["police",12,3],["flowers",12,5],["fire",12,6],["post",12,9],["store",13,9],["lantern",13,8],["diner",0,12],["sitter",1,12],["townhall",3,12],["church",6,12],["hutch",9,12,2],["bank",12,12],["bench",2,12],["blossom",5,12],["flowers",8,12],["mailbox",11,12],["tree",13,13],["flowers",5,5],["blossom",8,5],["pond",6,6],["park",7,7],["bench",5,7],["blossom",5,8],["flowers",8,8]],"spots":[["coffee",1.5,6.5],["eat",0.5,11.5],["shop",11.5,9.5],["play",7.5,8.5],["sit",5.5,6.5],["photo",6.5,5.5],["stroll",9.5,9.5],["stroll",4.5,4.5]],"conns":[["W",7,"road"],["W",6,"path"],["W",8,"path"]]}'::jsonb),
  ('maple_market', 1, 'Maple Market', 'A lively market avenue with shopfronts, a produce plaza and neighborhood services.', 'market_spine', 'shopping', 'com', '🍁', 14, 14, 'home', '{"roads":[[0,7,14,1],[5,1,1,6],[9,8,1,5]],"paths":[[0,6,5,1],[6,6,8,1],[0,8,9,1],[10,8,4,1],[4,1,1,5],[6,1,1,5],[8,9,1,4],[10,9,1,4],[0,2,4,1],[7,2,7,1],[0,11,8,1],[11,11,3,1],[10,3,1,2],[11,4,3,1]],"xwalks":[[2,7],[8,7],[12,7],[5,2],[5,5],[9,10]],"items":[["hutch",0,0,1],["hutch",2,0,0],["hay",4,0],["water",7,1],["garden",8,1],["hutch",9,0,4],["blossom",11,1],["flowers",12,1],["tree",13,1],["hospital",0,3],["school",2,3],["cafe",0,5],["store",1,5],["post",2,5],["bikerack",3,5],["police",7,3],["bench",9,3],["pond",11,3],["coffeecart",12,3],["table",13,3],["clover-produce-stand",7,5],["diner",8,5],["clothes",9,5],["furniture",10,5],["toys",11,5],["salon",12,5],["planter",13,5],["fire",0,9],["church",2,9],["townhall",4,9],["bank",6,9],["lantern",7,9],["hutch",0,12,2],["hutch",3,12,3],["sitter",6,12],["library",7,12],["mailbox",2,12],["blossom",5,12],["vet",11,9],["roomba",12,9],["park",13,9],["bench",11,10],["flowers",13,10],["garden",11,12],["hay",12,12],["planter",13,12],["tree",13,13]],"spots":[["coffee",0.5,6.5],["shop",1.5,6.5],["shop",7.5,6.5],["eat",8.5,6.5],["shop",10.5,6.5],["coffee",12.5,4.5],["photo",11.5,4.5],["stroll",6.5,2.5],["play",13.5,8.5]],"conns":[["W",7,"road"],["E",7,"road"],["W",6,"path"],["E",6,"path"],["W",8,"path"],["E",8,"path"]]}'::jsonb),
  ('riverside_quays', 1, 'Riverside Quays', 'A coastal town with a harbor promenade, waterside cafés and a quiet residential lane.', 'waterfront_promenade', 'shopping', 'com', '⚓', 14, 14, 'home', '{"roads":[[0,7,4,1],[4,1,1,12],[5,2,6,1],[5,10,9,1]],"paths":[[3,1,1,6],[3,8,1,5],[5,1,3,1],[10,1,1,1],[5,3,6,1],[5,4,1,5],[5,9,9,1],[5,11,9,1],[0,6,3,1],[0,8,3,1],[0,2,3,1],[2,11,1,1],[11,1,1,8],[8,5,3,1],[7,6,1,3],[8,6,1,1],[8,8,3,1],[0,13,14,1]],"xwalks":[[4,2],[4,6],[4,8],[4,11],[8,10],[12,10]],"items":[["hutch",0,0,4],["tree",2,0],["flowers",2,1],["hutch",0,3,0],["mailbox",2,4],["garden",0,5],["hay",1,5],["water",2,5],["hospital",0,9],["sitter",2,9],["hutch",0,11,1],["mailbox",2,12],["police",6,4],["fire",9,6],["school",12,3],["townhall",12,6],["church",8,0],["hutch",12,0,3],["garden",6,0],["hay",7,0],["library",6,8],["post",6,6],["store",6,7],["vet",8,4],["bank",10,4],["flowers",11,0],["tree",13,5],["cafe",7,12],["diner",10,12],["clover-produce-stand",12,12],["table",8,12],["table",11,12],["pond",6,12],["park",9,12],["bench",5,12],["palm",13,12],["lantern",8,7],["blossom",12,8]],"spots":[["coffee",7.5,11.5],["eat",10.5,11.5],["shop",12.5,11.5],["sit",5.5,11.5],["play",9.5,11.5],["photo",6.5,13.5],["stroll",11.5,13.5],["stroll",3.5,6.5]],"conns":[["W",7,"road"],["E",10,"road"],["W",6,"path"],["W",8,"path"],["E",9,"path"],["E",11,"path"]]}'::jsonb),
  ('sunset_creatives', 1, 'Sunset Creatives', 'A creative entertainment quarter with an arcade, library, sculpture courtyard, cafés and flower-lined homes.', 'creative_courtyards', 'entertainment', 'com', '🎨', 14, 14, 'home', '{"roads":[[0,7,7,1],[6,2,1,5],[6,8,1,5],[7,2,5,1],[7,12,5,1]],"paths":[[0,6,6,1],[0,8,6,1],[5,1,1,5],[5,9,1,4],[7,3,1,1],[7,11,5,1],[7,4,1,7],[8,7,6,1],[12,2,1,5],[12,8,1,4],[8,5,4,1],[8,9,4,1],[0,3,5,1],[0,11,5,1]],"xwalks":[[2,7],[5,7],[6,4],[6,10],[8,2],[8,12]],"items":[["hutch",0,1,2],["hutch",2,1,4],["school",0,4],["hospital",2,4],["flowers",4,5],["mailbox",4,2],["garden",4,4],["hay",5,0],["water",4,1],["tree",3,0],["blossom",0,0],["police",0,9],["fire",2,9],["sitter",4,9],["hutch",0,12,1],["hutch",2,12,0],["post",4,12],["playarcade",8,3],["popcorn-kiosk",9,3],["library",10,3],["planter",11,3],["bench",8,4],["statue",9,4],["flowers",10,4],["blossom",11,4],["cafe",8,6],["table",9,6],["coffeecart",10,6],["blossom",11,6],["toys",8,8],["table",9,8],["lantern",10,8],["flowers",11,8],["park",8,10],["bench",9,10],["diner",10,10],["lantern",11,10],["townhall",8,0],["church",10,0],["clover-produce-stand",12,1],["hutch",12,12,3],["bank",13,4],["clothes",13,5],["furniture",13,6],["salon",13,8],["store",13,9],["vet",13,10],["flowers",13,2],["blossom",13,3],["lantern",13,11],["bench",11,13],["flowers",10,13],["tree",7,13]],"spots":[["coffee",8.5,7.5],["photo",8.5,5.5],["photo",11.5,5.5],["music",10.5,7.5],["dance",11.5,7.5],["play",8.5,9.5],["sit",9.5,9.5],["eat",10.5,9.5],["stroll",12.5,10.5]],"conns":[["W",7,"road"],["W",6,"path"],["W",8,"path"],["E",7,"path"]]}'::jsonb),
  ('capital_square', 1, 'Capital Square', 'A civic town centered on a landmark square, with broad avenues and working services.', 'civic_avenues', 'downtown', 'down', '🏛️', 14, 14, 'home', '{"roads":[[0,7,14,1],[7,0,1,7],[7,8,1,6],[2,3,5,1],[8,11,5,1]],"paths":[[0,6,7,1],[8,6,6,1],[0,8,7,1],[8,8,6,1],[6,0,1,3],[6,4,1,2],[6,9,1,5],[8,0,1,6],[8,9,1,2],[8,12,1,2],[0,2,6,1],[4,4,2,1],[9,10,4,1],[9,12,1,1],[12,12,1,1],[0,11,6,1],[9,2,5,1],[9,3,5,1],[9,4,1,2],[13,4,1,2]],"xwalks":[[3,7],[7,5],[7,9],[11,7],[7,3],[7,11],[4,3],[10,11]],"items":[["hutch",0,0,0],["hutch",3,0,2],["mailbox",5,0],["tree",2,0],["flowers",5,1],["police",0,4],["fire",2,4],["post",4,5],["cafe",5,5],["tree",0,3],["blossom",1,3],["townhall",10,0],["church",12,0],["blossom",9,1],["flowers",4,10],["bench",9,0],["statue",11,4],["pond",11,5],["flowers",10,4],["flowers",12,4],["bench",10,5],["bench",12,5],["hospital",0,9],["school",2,9],["library",4,9],["vet",5,9],["hutch",0,12,4],["garden",3,12],["hay",4,12],["water",5,12],["bank",9,9],["diner",10,9],["store",11,9],["clover-produce-stand",12,9],["lantern",13,9],["hutch",10,12,1],["sitter",9,13],["park",13,12],["tree",13,13],["flowers",13,11],["tree",5,13]],"spots":[["photo",10.5,3.5],["photo",11.5,3.5],["stroll",9.5,5.5],["sit",12.5,6.5],["coffee",5.5,6.5],["work",9.5,8.5],["eat",10.5,8.5],["shop",11.5,8.5],["play",12.5,12.5]],"conns":[["W",7,"road"],["E",7,"road"],["N",7,"road"],["S",7,"road"],["W",6,"path"],["W",8,"path"],["E",6,"path"],["E",8,"path"]]}'::jsonb);

alter table public.city_layout_definitions enable row level security;
revoke all on public.city_layout_definitions from public, anon, authenticated;
grant select on public.city_layout_definitions to anon, authenticated;
create policy city_layout_definitions_read on public.city_layout_definitions
  for select to anon, authenticated using (true);
comment on table public.city_layout_definitions is
  'Immutable versioned island starter blueprints matched to the game catalog. Each actual building and island retains its own saved identity.';

-- Match a declared layout to the accepted checkpoint and existing projected buildings.
-- Parse JSON types before casting; tolerate malformed or unversioned older islands without
-- manufacturing tracking IDs, changing IDs, or assigning any legacy island a new design.
create view public.town_city_layouts with (security_invoker = true) as
with source as (
  select t.id as town_id, t.player_id, t.version as town_version, t.updated_at,
    t.state, m.map, i.item, i.ordinal
  from public.towns t
  cross join (values ('home'::text), ('city'::text)) m(map)
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(t.state -> 'islands' -> m.map) = 'array'
      then t.state -> 'islands' -> m.map else '[]'::jsonb end
  ) with ordinality i(item, ordinal)
  where i.item ->> 'kind' = 'town'
), parsed as (
  select s.*, d.design_code, d.design_version, d.display_name, d.theme, d.layout_character, d.zone, d.width, d.height,
    case when s.item ->> 'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (s.item ->> 'trackingId')::uuid end as location_id,
    case when jsonb_typeof(s.item -> 'id') = 'number' then (s.item -> 'id')::numeric end as number_id,
    case when jsonb_typeof(s.item -> 'x') = 'number' then (s.item -> 'x')::numeric end as x,
    case when jsonb_typeof(s.item -> 'y') = 'number' then (s.item -> 'y')::numeric end as y,
    case when jsonb_typeof(s.item -> 'rotation') = 'number' then (s.item -> 'rotation')::numeric end as rotation,
    case when jsonb_typeof(s.item -> 'builtDay') = 'number' then (s.item -> 'builtDay')::numeric end as built_day,
    case when jsonb_typeof(s.item -> 'builtTime') = 'number' then (s.item -> 'builtTime')::numeric end as built_time,
    case when jsonb_typeof(s.item -> 'buildCost') = 'number' then (s.item -> 'buildCost')::numeric end as build_cost
  from source s
  join public.city_layout_definitions d on d.design_code = s.item ->> 'designCode'
    and to_jsonb(d.design_version) = s.item -> 'designVersion'
    and d.map = s.map
    and to_jsonb(d.width) = s.item -> 'w' and to_jsonb(d.height) = s.item -> 'h'
), valid as materialized (
  select * from parsed
  where location_id is not null
    and number_id between 0 and 9007199254740991 and number_id = trunc(number_id)
    and x between -9007199254740991 and 9007199254740991 and x = trunc(x)
    and y between -9007199254740991 and 9007199254740991 and y = trunc(y)
), numeric_identity as (
  select distinct on (town_id, map, number_id) * from valid
  order by town_id, map, number_id, ordinal
), layouts as (
  select distinct on (town_id, location_id) * from numeric_identity
  order by town_id, location_id, map, ordinal
)
select l.town_id, l.player_id, l.town_version, l.location_id, l.number_id::bigint as numeric_location_id,
  l.design_code, l.design_version, l.display_name, l.theme, l.layout_character, l.zone, l.map,
  coalesce(d.district_name, case when jsonb_typeof(l.item -> 'name') = 'string' then l.item ->> 'name' end) as location_name,
  l.x::bigint as x, l.y::bigint as y, l.width, l.height,
  case when l.rotation between 0 and 3 and l.rotation = trunc(l.rotation) then l.rotation::smallint end as rotation,
  d.district_id, d.district_name,
  (select count(*) from public.town_buildings b
    where b.town_id = l.town_id and b.map = l.map
      and b.x >= l.x and b.x < l.x + l.width and b.y >= l.y and b.y < l.y + l.height
  ) as current_building_count,
  case when l.built_day between 1 and 2147483647 and l.built_day = trunc(l.built_day) then l.built_day::integer end as built_day,
  case when l.built_time >= 0 and l.built_time < 1e15 then l.built_time::double precision end as built_time,
  case when l.build_cost between 0 and 9007199254740991 and l.build_cost = round(l.build_cost, 2) then l.build_cost end as build_cost,
  l.updated_at as checkpoint_updated_at
from layouts l
left join lateral (
  select min(case when num.id between 0 and 9007199254740991 and num.id = trunc(num.id) then num.id::bigint end) as district_id,
    min(case when jsonb_typeof(h.item -> 'name') = 'string' then h.item ->> 'name' end) as district_name
  from jsonb_array_elements(case when jsonb_typeof(l.state -> 'hoods' -> l.map) = 'array'
    then l.state -> 'hoods' -> l.map else '[]'::jsonb end) h(item)
  cross join lateral (
    select case when jsonb_typeof(h.item -> 'id') = 'number' then (h.item -> 'id')::numeric end as id
  ) num
  where h.item -> 'island' = to_jsonb(l.number_id)
    and num.id between 0 and 9007199254740991 and num.id = trunc(num.id)
  having count(*) = 1
) d on true;

revoke all on public.town_city_layouts from public, anon, authenticated;
grant select on public.town_city_layouts to authenticated;
comment on view public.town_city_layouts is
  'Owner-scoped versioned city layouts present in accepted current cloud checkpoints. Current building count uses stable projected building anchors within the saved island footprint.';

-- Telemetry town IDs are separate from cloud town IDs. Report construction observations by
-- event identity and stable island UUID without attempting to join or reconstruct missing events.
create index gameplay_events_city_layout_history_idx on public.gameplay_events
  (player_id, town_id, occurred_at desc, event_id) where kind = 'city_layout_built';

create view public.gameplay_city_layout_history with (security_invoker = true) as
with parsed as (
  select e.player_id, e.town_id, e.event_id, e.game_day, e.game_time, e.occurred_at, e.received_at,
    d.design_code, d.design_version, d.map, d.width, d.height,
    case when e.data ->> 'location_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (e.data ->> 'location_id')::uuid end as location_id,
    case when jsonb_typeof(e.data -> 'numeric_location_id') = 'number' then (e.data -> 'numeric_location_id')::numeric end as number_id,
    case when jsonb_typeof(e.data -> 'cost') = 'number' then (e.data -> 'cost')::numeric end as cost,
    case when jsonb_typeof(e.data -> 'building_count') = 'number' then (e.data -> 'building_count')::numeric end as building_count,
    case when jsonb_typeof(e.data -> 'road_tiles') = 'number' then (e.data -> 'road_tiles')::numeric end as road_tiles,
    case when jsonb_typeof(e.data -> 'path_tiles') = 'number' then (e.data -> 'path_tiles')::numeric end as path_tiles,
    case when jsonb_typeof(e.data -> 'bridge_tiles') = 'number' then (e.data -> 'bridge_tiles')::numeric end as bridge_tiles,
    case when jsonb_typeof(e.data -> 'rotation') = 'number' then (e.data -> 'rotation')::numeric end as rotation,
    case when jsonb_typeof(e.data -> 'district_id') = 'number' then (e.data -> 'district_id')::numeric end as district_id,
    case when jsonb_typeof(e.data -> 'coordinate_x') = 'number' then (e.data -> 'coordinate_x')::numeric end as coordinate_x,
    case when jsonb_typeof(e.data -> 'coordinate_y') = 'number' then (e.data -> 'coordinate_y')::numeric end as coordinate_y
  from public.gameplay_events e
  join public.city_layout_definitions d on d.design_code = e.data ->> 'design_code'
    and to_jsonb(d.design_version) = e.data -> 'design_version' and d.map = e.data ->> 'map'
  where e.kind = 'city_layout_built'
), valid as materialized (
  select * from parsed
  where location_id is not null and location_id::text = lower(event_id)
    and number_id between 0 and 9007199254740991 and number_id = trunc(number_id)
    and cost between 0 and 9007199254740991 and cost = round(cost, 2)
    and building_count between 0 and width * height and building_count = trunc(building_count)
    and road_tiles between 0 and width * height and road_tiles = trunc(road_tiles)
    and path_tiles between 0 and width * height and path_tiles = trunc(path_tiles)
    and bridge_tiles between 0 and 9007199254740991 and bridge_tiles = trunc(bridge_tiles)
    and rotation between 0 and 3 and rotation = trunc(rotation)
    and district_id between 0 and 9007199254740991 and district_id = trunc(district_id)
    and coordinate_x between -9007199254740991 and 9007199254740991 and coordinate_x = trunc(coordinate_x)
    and coordinate_y between -9007199254740991 and 9007199254740991 and coordinate_y = trunc(coordinate_y)
)
select player_id, town_id, event_id, location_id, number_id::bigint as numeric_location_id,
  design_code, design_version, map, cost, building_count::integer, road_tiles::integer,
  path_tiles::integer, bridge_tiles::bigint, rotation::smallint, district_id::bigint,
  coordinate_x::bigint, coordinate_y::bigint, game_day, game_time, occurred_at, received_at
from valid;

revoke all on public.gameplay_city_layout_history from public, anon, authenticated;
grant select on public.gameplay_city_layout_history to authenticated;
comment on view public.gameplay_city_layout_history is
  'Owner-scoped typed construction observations by telemetry town and stable layout UUID. This is observed client history, not a financial ledger.';
