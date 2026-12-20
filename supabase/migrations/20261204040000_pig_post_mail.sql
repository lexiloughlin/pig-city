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
  fee_coins numeric(8, 2) not null check (fee_coins >= 0)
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
  is_final boolean not null
);
insert into public.mail_statuses values
  ('created', 1, false), ('accepted', 2, false), ('sorting', 3, false),
  ('out_for_delivery', 4, false), ('delivered', 5, true), ('returned', 6, true);

create table public.mail_status_transitions (
  from_status text not null references public.mail_statuses (status_key),
  to_status text not null references public.mail_statuses (status_key),
  reason text not null check (length(reason) between 1 and 60),
  primary key (from_status, to_status)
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
revoke all on public.mail_kinds, public.mail_statuses, public.mail_status_transitions from anon, authenticated;
grant select on public.mail_kinds, public.mail_statuses, public.mail_status_transitions to anon, authenticated;

-- History views (security_invoker: each player sees only their own events).
create view public.gameplay_mail_events with (security_invoker = true) as
select e.player_id, e.town_id, (e.data ->> 'mail_id')::bigint as mail_id, e.kind as event_kind,
  e.data ->> 'kind' as mail_kind, e.data ->> 'previous_status' as previous_status, e.data ->> 'status' as status,
  e.data ->> 'reason' as reason, coalesce(e.data ->> 'office_id', e.data ->> 'building_id') as office_id, e.data ->> 'carrier' as carrier,
  nullif(e.data ->> 'fee', '')::numeric as fee, e.game_day, e.game_time, e.occurred_at, e.event_id
from public.gameplay_events e
where e.kind in ('mail_created', 'mail_status_changed') and e.data ? 'mail_id';

create view public.gameplay_mail_items with (security_invoker = true) as
select distinct on (m.player_id, m.town_id, m.mail_id)
  m.player_id, m.town_id, m.mail_id, c.mail_kind, c.from_type, c.from_id, c.to_type, c.to_id,
  c.game_day as created_game_day, c.game_time as created_game_time, m.status as latest_status,
  m.game_time as status_game_time, m.office_id, c.gift_item, c.gift_quantity
from public.gameplay_mail_events m
left join lateral (
  select e.data ->> 'kind' as mail_kind, e.data ->> 'from_type' as from_type, e.data ->> 'from_id' as from_id,
    e.data ->> 'to_type' as to_type, e.data ->> 'to_id' as to_id, e.game_day, e.game_time,
    e.data #>> '{gift,item}' as gift_item, nullif(e.data #>> '{gift,qty}', '')::integer as gift_quantity
  from public.gameplay_events e
  where e.kind = 'mail_created' and e.town_id = m.town_id and e.player_id = m.player_id and (e.data ->> 'mail_id')::bigint = m.mail_id
  limit 1
) c on true
order by m.player_id, m.town_id, m.mail_id, m.game_time desc, m.occurred_at desc;

create view public.gameplay_postal_transactions with (security_invoker = true) as
select e.player_id, e.town_id, coalesce(e.data ->> 'office_id', e.data ->> 'building_id') as office_id, e.kind,
  case e.kind when 'mail_status_changed' then 'postage' when 'post_profit_collected' then 'transfer_to_town' end as entry_type,
  (e.data ->> 'mail_id')::bigint as mail_id,
  coalesce(nullif(e.data ->> 'fee', ''), nullif(e.data ->> 'amount', ''))::numeric as amount,
  e.game_day, e.game_time, e.occurred_at, e.event_id
from public.gameplay_events e
where (e.kind = 'mail_status_changed' and e.data ->> 'status' = 'accepted')
   or e.kind = 'post_profit_collected';

revoke all on public.gameplay_mail_events, public.gameplay_mail_items, public.gameplay_postal_transactions from anon, authenticated;
grant select on public.gameplay_mail_events, public.gameplay_mail_items, public.gameplay_postal_transactions to authenticated;
