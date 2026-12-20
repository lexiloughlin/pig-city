-- Pig Post: mail kinds, delivery statuses, post office levels, post office furniture and mail history views.
--
-- Where state lives (mirrors assets/js/pig-post.js, version 1):
--   * The current mail items (sender, recipient, day written, status, contents, gift, fee, office, carrier) are
--     the town checkpoint's postV1 block, and each post office's account (postage cash and counts) is that
--     building's post block. Both are saved atomically with version checks by the existing save_town and
--     restore_town RPCs. Each client operation validates first and changes nothing when it is refused.
--   * Every new item and every status change is an append-only public.gameplay_events row written by
--     public.ingest_gameplay (ownership checked, idempotent event ids): mail_created, mail_status_changed,
--     post_office_opened, post_profit_collected. Finished items older than the newest 300 are trimmed from the
--     checkpoint; their full history stays in gameplay_events.
--   * This migration adds the reference tables the game's rules come from and owner-scoped views that rebuild
--     each item's latest status, its timeline and postal revenue from that history. It reuses
--     building_level_configs, furniture_definitions and furniture_interactions from the Hay Mill migration.

create table public.mail_kinds (
  kind_key text primary key check (kind_key ~ '^[a-z_]{2,30}$'),
  name text not null check (length(name) between 1 and 60),
  is_parcel boolean not null,
  fee_coins numeric(8, 2) not null check (fee_coins between 0 and 999999.99),
  created_at timestamptz not null default now()
);
insert into public.mail_kinds values
  ('letter', 'Letter', false, 1),
  ('birthday', 'Birthday card', false, 1),
  ('friendship', 'Friendship letter', false, 1),
  ('invitation', 'Invitation', false, 1),
  ('gift', 'Gift', true, 3),
  ('business', 'Business letter', false, 1),
  ('order', 'Product order', true, 3),
  ('parcel', 'Parcel', true, 3),
  ('notice', 'Notice', false, 0),
  ('announcement', 'City announcement', false, 0);

create table public.mail_statuses (
  status_key text primary key check (status_key ~ '^[a-z_]{2,30}$'),
  sort_order integer not null unique check (sort_order between 1 and 20),
  is_final boolean not null,
  created_at timestamptz not null default now()
);
insert into public.mail_statuses values
  ('created', 1, false), ('accepted', 2, false), ('sorting', 3, false),
  ('out_for_delivery', 4, false), ('delivered', 5, true), ('returned', 6, true);

create table public.mail_status_transitions (
  from_status text not null references public.mail_statuses (status_key),
  to_status text not null references public.mail_statuses (status_key),
  reason text not null check (length(reason) between 1 and 60),
  created_at timestamptz not null default now(),
  primary key (from_status, to_status),
  check (from_status <> to_status)
);
insert into public.mail_status_transitions values
  ('created', 'accepted', 'accepted at a staffed counter'),
  ('accepted', 'sorting', 'picked up by a sorter'),
  ('sorting', 'out_for_delivery', 'carrier or van took it out'),
  ('out_for_delivery', 'delivered', 'handed to the recipient'),
  ('out_for_delivery', 'sorting', 'carrier went off shift'),
  ('accepted', 'returned', 'recipient gone'),
  ('sorting', 'returned', 'recipient gone'),
  ('out_for_delivery', 'returned', 'recipient gone'),
  ('accepted', 'created', 'post office closed'),
  ('sorting', 'created', 'post office closed'),
  ('out_for_delivery', 'created', 'post office closed');

alter table public.building_level_configs add column sort_per_minute integer check (sort_per_minute is null or sort_per_minute > 0);
alter table public.building_level_configs add column carry_capacity integer check (carry_capacity is null or carry_capacity > 0);
insert into public.building_level_configs (building_type, level, config_version, level_name, worker_slots, stations, sort_per_minute, carry_capacity) values
  ('post', 1, 1, 'Neighborhood Post Office', 3, '{"counter":1,"sorter":1,"carrier":1}', 6, 4),
  ('post', 2, 1, 'Expanded Post Office', 5, '{"counter":2,"sorter":1,"carrier":2}', 12, 6),
  ('post', 3, 1, 'Central Postal Distribution Center', 7, '{"counter":2,"sorter":2,"carrier":3}', 24, 10);

insert into public.furniture_definitions
  (furniture_key, display_name, category, placement_layer, tile_width, tile_depth, price_coins, comfort, building_type) values
  ('post-service-counter', 'Postal Service Counter', 'floor', 'floor', 3, 1, 44, 3, 'post'),
  ('post-sorting-desk', 'Letter Sorting Desk', 'floor', 'floor', 3, 1, 38, 2, 'post'),
  ('post-mail-cubbies', 'Wooden Mail Cubbies', 'floor', 'floor', 2, 1, 30, 3, 'post'),
  ('post-package-shelf', 'Package Storage Shelf', 'floor', 'floor', 2, 1, 28, 2, 'post'),
  ('post-wrapping-station', 'Wrapping Station', 'floor', 'floor', 3, 1, 26, 3, 'post'),
  ('post-stamp-display', 'Stamp Display', 'floor', 'floor', 2, 1, 20, 3, 'post'),
  ('post-writing-desk', 'Writing Desk', 'floor', 'floor', 2, 1, 24, 3, 'post'),
  ('post-mailbox', 'Pig Post Mailbox', 'floor', 'floor', 1, 1, 16, 2, 'post'),
  ('post-delivery-bag', 'Delivery Bag', 'floor', 'floor', 1, 1, 12, 2, 'post'),
  ('post-postal-sign', 'Postal Sign', 'floor', 'floor', 1, 1, 14, 2, 'post'),
  ('post-waiting-bench', 'Customer Waiting Bench', 'floor', 'floor', 3, 1, 22, 4, 'post'),
  ('post-parcel-cart', 'Parcel Cart', 'floor', 'floor', 2, 1, 32, 2, 'post');

insert into public.furniture_artwork (furniture_key, variant_key, revision, sprite_path, render_width, anchor_y)
select furniture_key, 'default', 1, 'assets/sprites/pig-post/' || furniture_key || '.png', tile_width * 38, 0.93
from public.furniture_definitions where building_type = 'post';

insert into public.furniture_interactions values
  ('post-service-counter', 'counter', 'Taking letters and postage', 1, true),
  ('post-sorting-desk', 'sorter', 'Sorting mail into routes', 1, true),
  ('post-parcel-cart', 'carrier', 'Loading parcels for a round', 1, true),
  ('post-wrapping-station', 'wrapping', 'Wrapping gifts', 1, false),
  ('post-writing-desk', 'writing', 'Writing a letter', 1, false),
  ('post-waiting-bench', 'waiting', 'Waiting in line', 3, false);

alter table public.mail_kinds enable row level security;
alter table public.mail_statuses enable row level security;
alter table public.mail_status_transitions enable row level security;
create policy "mail kinds are readable" on public.mail_kinds for select to anon, authenticated using (true);
create policy "mail statuses are readable" on public.mail_statuses for select to anon, authenticated using (true);
create policy "mail status transitions are readable" on public.mail_status_transitions for select to anon, authenticated using (true);
revoke all on public.mail_kinds, public.mail_statuses, public.mail_status_transitions from public, anon, authenticated;
grant select on public.mail_kinds, public.mail_statuses, public.mail_status_transitions to anon, authenticated;

-- History views keep the existing owner-only RLS on the telemetry town. New items carry a stable
-- UUID and transition index; older numeric identities remain usable without changing their saved IDs.
create index gameplay_events_post_history_idx on public.gameplay_events
  (player_id, town_id, kind, occurred_at desc, game_time desc, event_id desc)
  where kind in ('mail_created', 'mail_status_changed', 'post_profit_collected');

create view public.gameplay_mail_events with (security_invoker = true) as
with typed as (
  select e.player_id, e.town_id, e.kind as event_kind, e.game_day, e.game_time, e.occurred_at, e.event_id,
    case when jsonb_typeof(e.data -> 'mail_id') = 'number' then (e.data -> 'mail_id')::numeric end as mail_number,
    case when e.data ->> 'mail_tracking_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (e.data ->> 'mail_tracking_id')::uuid end as mail_tracking_id,
    e.data ->> 'mail_tracking_id' is null as legacy_identity,
    case when jsonb_typeof(e.data -> 'transition_index') = 'number' then (e.data -> 'transition_index')::numeric end as transition_number,
    e.data ->> 'transition_index' is null as no_transition,
    e.data ->> 'kind' as mail_kind, e.data ->> 'previous_status' as previous_status, e.data ->> 'status' as status,
    case when jsonb_typeof(e.data -> 'reason') = 'string' then left(e.data ->> 'reason', 120) end as reason,
    case when e.data ? 'office_id' then e.data ->> 'office_id' else e.data ->> 'building_id' end as office_key,
    case when jsonb_typeof(e.data -> 'carrier') in ('string', 'number') then left(e.data ->> 'carrier', 120) end as carrier,
    case when jsonb_typeof(e.data -> 'fee') = 'number' then (e.data -> 'fee')::numeric end as fee_number,
    case when e.data ->> 'from_type' in ('pig', 'player', 'business', 'city') then e.data ->> 'from_type' end as from_type,
    case when jsonb_typeof(e.data -> 'from_id') in ('string', 'number') and length(e.data ->> 'from_id') between 1 and 120
      then e.data ->> 'from_id' end as from_id,
    case when e.data ->> 'to_type' in ('pig', 'player', 'business', 'city') then e.data ->> 'to_type' end as to_type,
    case when jsonb_typeof(e.data -> 'to_id') in ('string', 'number') and length(e.data ->> 'to_id') between 1 and 120
      then e.data ->> 'to_id' end as to_id,
    case when e.data #>> '{gift,item}' in ('hay', 'water', 'veg', 'coins') then e.data #>> '{gift,item}' end as gift_item,
    case when jsonb_typeof(e.data #> '{gift,qty}') = 'number' then (e.data #> '{gift,qty}')::numeric end as gift_number,
    e.data ->> 'gift' is null as no_gift
  from public.gameplay_events e
  where e.kind in ('mail_created', 'mail_status_changed')
), checked as (
  select *,
    case when mail_number between 1 and 9007199254740991 and mail_number = trunc(mail_number)
      then mail_number::bigint end as mail_id,
    case when transition_number between 0 and 9007199254740991 and transition_number = trunc(transition_number)
      then transition_number::bigint end as transition_index,
    case when office_key ~ '^[A-Za-z0-9_-]{1,120}$' then office_key end as office_id,
    case when fee_number between 0 and 9007199254740991 and fee_number = round(fee_number, 2) then fee_number end as fee,
    case when gift_number between 1 and 999 and gift_number = trunc(gift_number) then gift_number::integer end as gift_quantity
  from typed
)
select c.player_id, c.town_id, c.mail_id, c.event_kind, c.mail_kind, c.previous_status, c.status,
  c.reason, c.office_id, c.carrier, c.fee, c.game_day, c.game_time, c.occurred_at, c.event_id,
  c.mail_tracking_id, c.transition_index, c.from_type, c.from_id, c.to_type, c.to_id,
  case when c.gift_quantity is not null then c.gift_item end as gift_item,
  case when c.gift_item is not null then c.gift_quantity end as gift_quantity
from checked c join public.mail_kinds k on k.kind_key = c.mail_kind
join public.mail_statuses s on s.status_key = c.status
where c.mail_id is not null and (c.legacy_identity or c.mail_tracking_id is not null)
  and (c.no_transition or c.transition_index is not null)
  and (c.office_key is null or c.office_id is not null)
  and ((c.event_kind = 'mail_created' and c.status = 'created' and c.previous_status is null
      and (c.transition_index is null or c.transition_index = 0)
      and c.from_type is not null and (c.from_type in ('player', 'city') or c.from_id is not null)
      and c.to_type is not null and (c.to_type in ('player', 'city') or c.to_id is not null)
      and (c.no_gift or (k.is_parcel and c.gift_item is not null and c.gift_quantity is not null)))
    or (c.event_kind = 'mail_status_changed' and (c.transition_index is null or c.transition_index > 0)
      and exists (select 1 from public.mail_status_transitions t where t.from_status = c.previous_status and t.to_status = c.status)));

create view public.gameplay_mail_items with (security_invoker = true) as
with items as (
  select m.*, coalesce(m.mail_tracking_id::text, 'legacy:' || m.mail_id::text) as identity,
    s.sort_order
  from public.gameplay_mail_events m join public.mail_statuses s on s.status_key = m.status
), latest as (
  select distinct on (player_id, town_id, identity) * from items
  order by player_id, town_id, identity, occurred_at desc, transition_index desc nulls last,
    game_time desc, sort_order desc, event_id desc
), created as (
  select distinct on (player_id, town_id, identity) * from items where event_kind = 'mail_created'
  order by player_id, town_id, identity, occurred_at, game_time, event_id
)
select m.player_id, m.town_id, m.mail_id, coalesce(c.mail_kind, m.mail_kind) as mail_kind,
  c.from_type, c.from_id, c.to_type, c.to_id,
  c.game_day as created_game_day, c.game_time as created_game_time, m.status as latest_status,
  m.game_time as status_game_time, case when m.status <> 'created' then m.office_id end as office_id,
  c.gift_item, c.gift_quantity, m.mail_tracking_id, m.transition_index, m.occurred_at as status_occurred_at
from latest m left join created c on c.player_id = m.player_id and c.town_id = m.town_id and c.identity = m.identity;

create view public.gameplay_postal_transactions with (security_invoker = true) as
with collections as (
  select e.player_id, e.town_id, e.kind, e.game_day, e.game_time, e.occurred_at, e.event_id,
    case when e.data ? 'office_id' then e.data ->> 'office_id' else e.data ->> 'building_id' end as office_id,
    case when jsonb_typeof(e.data -> 'amount') = 'number' then (e.data -> 'amount')::numeric end as amount
  from public.gameplay_events e where e.kind = 'post_profit_collected'
)
select m.player_id, m.town_id, m.office_id, m.event_kind as kind,
  'postage'::text as entry_type, m.mail_id, m.fee as amount,
  m.game_day, m.game_time, m.occurred_at, m.event_id, m.mail_tracking_id
from public.gameplay_mail_events m
where m.event_kind = 'mail_status_changed' and m.status = 'accepted' and m.office_id is not null and m.fee is not null
union all
select player_id, town_id, office_id, kind, 'transfer_to_town', null::bigint, amount,
  game_day, game_time, occurred_at, event_id, null::uuid
from collections
where office_id ~ '^[A-Za-z0-9_-]{1,120}$' and amount between 0.01 and 9007199254740991 and amount = round(amount, 2);

revoke all on public.gameplay_mail_events, public.gameplay_mail_items, public.gameplay_postal_transactions from public, anon, authenticated;
grant select on public.gameplay_mail_events, public.gameplay_mail_items, public.gameplay_postal_transactions to authenticated;

comment on view public.gameplay_mail_events is 'Validated owner-scoped client observations. Original numeric IDs are retained; new mail UUIDs distinguish items recreated after restoring a checkpoint.';
comment on view public.gameplay_mail_items is 'Latest observed status by owner, telemetry town and stable mail UUID (legacy numeric ID fallback). Wall time determines the observed timeline after restore; transition index resolves same-tick modern events. Missing creation observations stay unknown.';
comment on view public.gameplay_postal_transactions is 'Validated postage and collection observations, including zero-fee reacceptance. This report is not an authoritative financial ledger.';
