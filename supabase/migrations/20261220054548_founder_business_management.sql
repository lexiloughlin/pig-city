-- Founder Business Genius: owner-scoped management read models over accepted checkpoints.
-- Current management lives on an existing tracked building; the versioned checkpoint remains its only writer.
-- New definitions and views do not rewrite any existing save or balance.
create table public.founder_business_eligible_types (
  preset_code text not null references public.character_presets(code),
  building_type text not null check (building_type ~ '^[a-z][a-z0-9_-]{0,79}$'),
  productivity_mode text not null check (productivity_mode in ('harvest','batch','sorting','logistics','work')),
  created_at timestamptz not null default now(),
  primary key (preset_code, building_type)
);
insert into public.founder_business_eligible_types (preset_code, building_type, productivity_mode) values
  ('lexi_founder_v1', 'hay', 'harvest'),
  ('lexi_founder_v1', 'water', 'harvest'),
  ('lexi_founder_v1', 'garden', 'harvest'),
  ('lexi_founder_v1', 'haymill', 'batch'),
  ('lexi_founder_v1', 'mochibakery', 'batch'),
  ('lexi_founder_v1', 'post', 'sorting'),
  ('lexi_founder_v1', 'warehouse', 'logistics'),
  ('lexi_founder_v1', 'artstudio', 'work'),
  ('lexi_founder_v1', 'artgallery', 'work'),
  ('lexi_founder_v1', 'bank', 'work'),
  ('lexi_founder_v1', 'cafe', 'work'),
  ('lexi_founder_v1', 'salon', 'work'),
  ('lexi_founder_v1', 'toys', 'work'),
  ('lexi_founder_v1', 'sizzle-hotpot', 'work'),
  ('lexi_founder_v1', 'lantern-night-market', 'work'),
  ('lexi_founder_v1', 'popcorn-kiosk', 'work'),
  ('lexi_founder_v1', 'clover-produce-stand', 'work'),
  ('lexi_founder_v1', 'diner', 'work'),
  ('lexi_founder_v1', 'store', 'work'),
  ('lexi_founder_v1', 'furniture', 'work'),
  ('lexi_founder_v1', 'clothes', 'work'),
  ('lexi_founder_v1', 'office', 'work'),
  ('lexi_founder_v1', 'factory', 'work'),
  ('lexi_founder_v1', 'market', 'work'),
  ('lexi_founder_v1', 'sushi', 'work'),
  ('lexi_founder_v1', 'dealer', 'work'),
  ('lexi_founder_v1', 'pcse', 'work'),
  ('lexi_founder_v1', 'bbb', 'work'),
  ('lexi_founder_v1', 'squealtopia', 'work'),
  ('lexi_founder_v1', 'finoffice', 'work'),
  ('lexi_founder_v1', 'bronsonbank', 'work'),
  ('lexi_founder_v1', 'adamlaw', 'work'),
  ('lexi_founder_v1', 'tokiramen', 'work'),
  ('lexi_founder_v1', 'misomarket', 'work'),
  ('lexi_founder_v1', 'wheekcoffee', 'work'),
  ('lexi_founder_v1', 'resorthotel', 'work'),
  ('lexi_founder_v1', 'casino', 'work'),
  ('lexi_founder_v1', 'resortpool', 'work'),
  ('lexi_founder_v1', 'showstage', 'work'),
  ('lexi_founder_v1', 'lighthouse', 'work'),
  ('lexi_founder_v1', 'marina', 'work'),
  ('lexi_founder_v1', 'seafoodshop', 'work'),
  ('lexi_founder_v1', 'ct_hayfuturesbank', 'work'),
  ('lexi_founder_v1', 'ct_wheekcapital', 'work'),
  ('lexi_founder_v1', 'ct_squeaklaw', 'work'),
  ('lexi_founder_v1', 'ct_carrotinsurance', 'work'),
  ('lexi_founder_v1', 'ct_cavytrust', 'work'),
  ('lexi_founder_v1', 'ct_pelletlogistics', 'work'),
  ('lexi_founder_v1', 'ct_timothytech', 'work'),
  ('lexi_founder_v1', 'ct_masakiinvest', 'work'),
  ('lexi_founder_v1', 'ct_oxbowrealty', 'work'),
  ('lexi_founder_v1', 'ct_parsleypharma', 'work'),
  ('lexi_founder_v1', 'ct_whiskermedia', 'work'),
  ('lexi_founder_v1', 'ct_burrowmortgage', 'work'),
  ('lexi_founder_v1', 'ct_veggiewheekfoods', 'work'),
  ('lexi_founder_v1', 'ct_hutchholdings', 'work'),
  ('lexi_founder_v1', 'ct_bronsonenergy', 'work'),
  ('lexi_founder_v1', 'ct_nibbleanalytics', 'work'),
  ('lexi_founder_v1', 'ct_cheekycloud', 'work'),
  ('lexi_founder_v1', 'ct_haystackexchange', 'work'),
  ('lexi_founder_v1', 'ct_guineagrid', 'work'),
  ('lexi_founder_v1', 'ct_snoutconsulting', 'work'),
  ('lexi_founder_v1', 'ct_adampartners', 'work'),
  ('lexi_founder_v1', 'ct_popcornlabs', 'work'),
  ('lexi_founder_v1', 'ct_lettucelogistics', 'work'),
  ('lexi_founder_v1', 'ct_cozycavyreit', 'work'),
  ('lexi_founder_v1', 'ct_pokepayments', 'work'),
  ('lexi_founder_v1', 'ct_tokitelecom', 'work'),
  ('lexi_founder_v1', 'ct_mochiventures', 'work'),
  ('lexi_founder_v1', 'ct_misosoupfoods', 'work'),
  ('lexi_founder_v1', 'ct_pigcivictower', 'work'),
  ('lexi_founder_v1', 'ct_pigcitycapital', 'work');

alter table public.founder_business_eligible_types enable row level security;
revoke all on public.founder_business_eligible_types from public, anon, authenticated;
grant select on public.founder_business_eligible_types to anon, authenticated;
create policy founder_business_definitions_read on public.founder_business_eligible_types
  for select to anon, authenticated using (true);

-- Match the building and resident by the accepted cloud town and its existing tracking IDs.
-- An offline founder is a checkpoint-reported resident until the selected account character is linked.
create view public.town_founder_managed_businesses with (security_invoker = true) as
with source as (
  select t.id as town_id, t.player_id, t.version as town_version, t.state, item, 1 as map_order, ordinal
  from public.towns t cross join lateral jsonb_array_elements(case when jsonb_typeof(t.state->'buildings')='array' then t.state->'buildings' else '[]'::jsonb end) with ordinality as h(item,ordinal)
  union all
  select t.id,t.player_id,t.version,t.state,item,2,ordinal
  from public.towns t cross join lateral jsonb_array_elements(case when jsonb_typeof(t.state->'city')='array' then t.state->'city' else '[]'::jsonb end) with ordinality as c(item,ordinal)
), tracked as (
  select distinct on (town_id, lower(item->>'trackingId')) town_id,player_id,town_version,state,item
  from source where jsonb_typeof(item)='object' and item->>'trackingId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  order by town_id,lower(item->>'trackingId'),map_order,ordinal
), candidates as (
  select *, item->'founderManager' as a from tracked where jsonb_typeof(item->'founderManager')='object'
)
select s.town_id, s.player_id, s.town_version, b.tracking_id as building_tracking_id, b.building_type, b.map,
  c.citizen_id as manager_citizen_id, c.tracking_id as manager_tracking_id, c.name as manager_name,
  case when s.a->>'assignment_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (s.a->>'assignment_id')::uuid end as assignment_id,
  r.preset_code, d.business_productivity_bps as bonus_basis_points,
  case when b.building_type='mochibakery' and s.state->'economyBeta' is distinct from 'true'::jsonb then 'work' else r.productivity_mode end as productivity_mode,
  case when jsonb_typeof(s.a->'day')='number' then (s.a->>'day')::numeric end as assigned_game_day,
  case when jsonb_typeof(s.a->'time')='number' then (s.a->>'time')::numeric end as assigned_game_time,
  case when length(s.a->>'created_at') <= 40 and pg_input_is_valid(s.a->>'created_at','timestamp with time zone') then (s.a->>'created_at')::timestamptz end as assigned_at,
  case when p.id is not null then 'account_linked' else 'checkpoint_reported' end as identity_verification
from candidates s
join public.town_buildings b on b.town_id=s.town_id and b.tracking_id::text=lower(s.item->>'trackingId') and b.building_type=s.item->>'type'
join public.founder_business_eligible_types r on r.preset_code=s.a->>'preset_code' and r.building_type=b.building_type
join public.character_presets d on d.code=r.preset_code
join public.town_citizens c on c.town_id=s.town_id and c.citizen_id::text=s.a->>'manager_citizen_id' and c.tracking_id::text=lower(s.a->>'manager_tracking_id')
join lateral (select pig from jsonb_array_elements(case when jsonb_typeof(s.state->'pigs')='array' then s.state->'pigs' else '[]'::jsonb end) with ordinality as residents(pig,ordinal)
  where jsonb_typeof(pig)='object' and pig->>'id'=c.citizen_id::text and lower(pig->>'trackingId')=c.tracking_id::text
  order by ordinal limit 1) m on m.pig->>'preset_code'=r.preset_code and jsonb_typeof(m.pig->'mainPig')='string' and length(m.pig->>'mainPig') between 1 and 160
left join public.player_characters p on p.player_id=s.player_id and p.id::text=lower(m.pig->>'mainPig') and p.preset_code=r.preset_code and p.status='active'
where s.a->'version'='1'::jsonb and s.a->>'preset_code'='lexi_founder_v1' and s.a->'rate_bps'=to_jsonb(d.business_productivity_bps)
  and s.a->>'assignment_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  and jsonb_typeof(s.a->'manager_citizen_id')='number' and jsonb_typeof(s.a->'day')='number' and jsonb_typeof(s.a->'time')='number'
  and case when jsonb_typeof(s.a->'day')='number' then (s.a->>'day')::numeric between 1 and 9007199254740991 and trunc((s.a->>'day')::numeric)=(s.a->>'day')::numeric else false end
  and case when jsonb_typeof(s.a->'time')='number' then (s.a->>'time')::numeric between 0 and 9007199254740991 else false end
  and length(s.a->>'created_at') <= 40 and pg_input_is_valid(s.a->>'created_at','timestamp with time zone');
revoke all on public.town_founder_managed_businesses from public, anon, authenticated;
grant select on public.town_founder_managed_businesses to authenticated;
comment on view public.town_founder_managed_businesses is 'Current checkpoint-reported founder management and account identity verification; the versioned town checkpoint remains authoritative.';

create index gameplay_founder_assignment_history_idx on public.gameplay_events(player_id,town_id,(data->>'founder_assignment_id'),occurred_at)
where data ? 'founder_assignment_id';
create view public.gameplay_founder_management_history with (security_invoker = true) as
select e.player_id,e.town_id,e.event_id,e.kind,e.game_day,e.game_time,e.occurred_at,
  case when e.data->>'founder_assignment_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (e.data->>'founder_assignment_id')::uuid end as assignment_id,
  case when e.data->>'founder_manager_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (e.data->>'founder_manager_id')::uuid end as manager_tracking_id,
  case when e.data->>'building_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (e.data->>'building_id')::uuid end as building_tracking_id,
  e.data->>'founder_mode' as productivity_mode, 1000 as bonus_basis_points,
  case when jsonb_typeof(e.data->'founder_units')='number' then
    case when (e.data->>'founder_units')::numeric between 1 and 9007199254740991
      and trunc((e.data->>'founder_units')::numeric)=(e.data->>'founder_units')::numeric
      then (e.data->>'founder_units')::numeric end
  end as observed_units
from public.gameplay_events e
where e.kind in ('founder_management_started','founder_management_ended','founder_productivity','wage_paid','farm_harvest','mill_batch_started','mill_batch_completed','economy_batch_started','economy_batch_completed','mail_status_changed','supply_dispatched','supply_delivered')
  and e.data->>'founder_assignment_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  and e.data->>'founder_manager_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  and e.data->>'building_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  and e.data->'founder_rate_bps'='1000'::jsonb and e.data->>'founder_mode' in ('harvest','batch','sorting','logistics','work');
revoke all on public.gameplay_founder_management_history from public, anon, authenticated;
grant select on public.gameplay_founder_management_history to authenticated;
comment on view public.gameplay_founder_management_history is 'Observed owner-scoped founder assignments and completed activity. It is an observation history, not a financial ledger.';
