-- Main Pig: one personalized guinea pig per player, owned by the account and placed into towns as a citizen.
--
-- Design
--   * Identity and appearance are ACCOUNT level (player_characters, character_appearance, interests, wardrobe).
--     They are stored once and stay the same in every town the player owns.
--   * Presence in a town is CITY level (character_city_memberships): which town, and which citizen in that
--     town's save represents the character. Residence, job, position and relationships stay with that citizen.
--   * All writes go through two SECURITY DEFINER functions that check auth.uid(). Clients get SELECT only,
--     so a player cannot grant themselves wardrobe items or edit another player's character.
--   * Nothing here reads or changes towns.state. Existing towns and saves are untouched.
-- Rollback: drop the two functions, then the tables in reverse order. No existing object is altered.

-- ---------- catalogs (definitions, readable by everyone) ----------
create table public.pig_breeds (
  code text primary key check (code ~ '^[a-z_]{2,24}$'),
  name text not null,
  description text not null,
  fur_length text not null check (fur_length in ('none', 'short', 'medium', 'long')),
  render jsonb not null default '{}'::jsonb check (jsonb_typeof(render) = 'object'),
  sort_order int not null default 0
);
comment on table public.pig_breeds is 'Breed catalog. render holds the drawing hints used by assets/js/pig-looks.js.';

create table public.character_interest_catalog (
  code text primary key check (code ~ '^[a-z_]{2,24}$'),
  name text not null,
  sort_order int not null default 0
);

create table public.wardrobe_items (
  code text primary key check (code ~ '^[a-z_]{2,32}$'),
  name text not null,
  slot text not null check (slot in ('head', 'face', 'neck', 'body', 'back')),
  rarity text not null default 'common' check (rarity in ('common', 'uncommon', 'rare', 'seasonal')),
  price_coins int not null default 0 check (price_coins >= 0),
  is_starter boolean not null default false,
  unlock_rule text,
  sort_order int not null default 0,
  unique (code, slot)
);
comment on column public.wardrobe_items.is_starter is 'Starter items are granted to every Main Pig when it is saved.';
comment on column public.wardrobe_items.unlock_rule is 'Planned: how a non-starter item is earned. No purchase or unlock flow exists yet.';

-- ---------- account-level character ----------
create table public.player_characters (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  name varchar(24) not null check (char_length(btrim(name)) between 1 and 24),
  nickname varchar(24),
  biography varchar(280),
  pronouns varchar(24),
  birthday_month smallint check (birthday_month between 1 and 12),
  birthday_day smallint check (birthday_day between 1 and 31),
  breed_code text not null references public.pig_breeds (code),
  personality text not null check (personality in ('creative', 'adventurous', 'social', 'ambitious', 'cozy', 'playful',
    'curious', 'athletic', 'independent', 'friendly', 'shy', 'energetic', 'intellectual', 'entrepreneurial', 'nature_loving')),
  secondary_traits text[] not null default '{}' check (
    cardinality(secondary_traits) <= 2 and secondary_traits <@ array['creative', 'adventurous', 'social', 'ambitious', 'cozy',
      'playful', 'curious', 'athletic', 'independent', 'friendly', 'shy', 'energetic', 'intellectual', 'entrepreneurial', 'nature_loving']),
  favorite_food varchar(24),
  favorite_color varchar(7) check (favorite_color ~ '^#[0-9a-f]{6}$'),
  favorite_place varchar(40),
  status text not null default 'active' check (status in ('draft', 'active', 'retired')),
  is_main boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((birthday_month is null) = (birthday_day is null))
);
comment on table public.player_characters is 'Account-level playable characters. The pig''s birthday is a month and day only; it is not the player''s date of birth.';
-- One Main Pig per player (a draft counts, so two tabs cannot create two). More playable characters can be
-- added later as rows with is_main = false.
create unique index player_characters_one_main on public.player_characters (player_id) where is_main and status <> 'retired';
create index player_characters_player on public.player_characters (player_id);

create table public.character_appearance (
  character_id uuid primary key references public.player_characters (id) on delete cascade,
  primary_color varchar(7) not null check (primary_color ~ '^#[0-9a-f]{6}$'),
  secondary_color varchar(7) not null check (secondary_color ~ '^#[0-9a-f]{6}$'),
  tertiary_color varchar(7) not null check (tertiary_color ~ '^#[0-9a-f]{6}$'),
  coat_pattern text not null check (coat_pattern in ('solid', 'two_tone', 'tricolor', 'spotted', 'dalmatian', 'agouti', 'brindle', 'custom')),
  eye_color varchar(7) not null check (eye_color ~ '^#[0-9a-f]{6}$'),
  ear_shape text not null check (ear_shape in ('petal', 'round', 'droopy')),
  ear_color varchar(7) not null check (ear_color ~ '^#[0-9a-f]{6}$'),
  nose_color varchar(7) not null check (nose_color ~ '^#[0-9a-f]{6}$'),
  body_shape text not null check (body_shape in ('classic', 'round', 'slim', 'chunky')),
  hair_tuft text not null default 'none' check (hair_tuft in ('none', 'tuft', 'swoop', 'spiky')),
  markings text[] not null default '{}' check (markings <@ array['cheek', 'eye_patch', 'blaze', 'chin', 'saddle', 'rear']),
  appearance_version int not null default 1 check (appearance_version >= 1),
  updated_at timestamptz not null default now()
);

create table public.character_interests (
  character_id uuid not null references public.player_characters (id) on delete cascade,
  interest_code text not null references public.character_interest_catalog (code),
  primary key (character_id, interest_code)
);

create table public.character_items (
  character_id uuid not null references public.player_characters (id) on delete cascade,
  item_code text not null references public.wardrobe_items (code),
  source text not null default 'starter' check (source in ('starter', 'purchase', 'achievement', 'seasonal')),
  acquired_at timestamptz not null default now(),
  primary key (character_id, item_code)
);

-- One item per slot. The composite foreign keys mean a pig can only wear an item it owns, in that item's slot.
create table public.character_equipment (
  character_id uuid not null,
  slot text not null,
  item_code text not null,
  primary key (character_id, slot),
  foreign key (character_id, item_code) references public.character_items (character_id, item_code) on delete cascade,
  foreign key (item_code, slot) references public.wardrobe_items (code, slot)
);

-- ---------- city-level presence ----------
create table public.character_city_memberships (
  character_id uuid not null references public.player_characters (id) on delete cascade,
  town_id uuid not null references public.towns (id) on delete cascade,
  citizen_id bigint not null check (citizen_id between 0 and 9007199254740991),
  status text not null default 'active' check (status in ('active', 'left')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (character_id, town_id),
  unique (town_id, citizen_id)
);
comment on table public.character_city_memberships is 'Which citizen in a town''s save represents the character. citizen_id is the save''s pig id, as in town_citizens.';
create index character_city_memberships_town on public.character_city_memberships (town_id);

-- ---------- access: read your own, write only through the functions below ----------
alter table public.pig_breeds enable row level security;
alter table public.character_interest_catalog enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.player_characters enable row level security;
alter table public.character_appearance enable row level security;
alter table public.character_interests enable row level security;
alter table public.character_items enable row level security;
alter table public.character_equipment enable row level security;
alter table public.character_city_memberships enable row level security;

revoke all on public.pig_breeds, public.character_interest_catalog, public.wardrobe_items, public.player_characters,
  public.character_appearance, public.character_interests, public.character_items, public.character_equipment,
  public.character_city_memberships from public, anon, authenticated;
grant select on public.pig_breeds, public.character_interest_catalog, public.wardrobe_items to anon, authenticated;
grant select on public.player_characters, public.character_appearance, public.character_interests, public.character_items,
  public.character_equipment, public.character_city_memberships to authenticated;

create policy pig_breeds_read on public.pig_breeds for select to anon, authenticated using (true);
create policy character_interest_catalog_read on public.character_interest_catalog for select to anon, authenticated using (true);
create policy wardrobe_items_read on public.wardrobe_items for select to anon, authenticated using (true);
create policy player_characters_owner_read on public.player_characters for select to authenticated
  using (player_id = (select auth.uid()));
create policy character_appearance_owner_read on public.character_appearance for select to authenticated
  using (character_id in (select c.id from public.player_characters c where c.player_id = (select auth.uid())));
create policy character_interests_owner_read on public.character_interests for select to authenticated
  using (character_id in (select c.id from public.player_characters c where c.player_id = (select auth.uid())));
create policy character_items_owner_read on public.character_items for select to authenticated
  using (character_id in (select c.id from public.player_characters c where c.player_id = (select auth.uid())));
create policy character_equipment_owner_read on public.character_equipment for select to authenticated
  using (character_id in (select c.id from public.player_characters c where c.player_id = (select auth.uid())));
create policy character_city_memberships_owner_read on public.character_city_memberships for select to authenticated
  using (character_id in (select c.id from public.player_characters c where c.player_id = (select auth.uid())));

-- ---------- save the Main Pig (create or update, safe to repeat) ----------
-- p: { name, nickname, biography, pronouns, birthday_month, birthday_day, breed, personality, secondary_traits[],
--      favorite_food, favorite_color, favorite_place, status ('draft'|'active'), display_name,
--      appearance: { primary_color, secondary_color, tertiary_color, coat_pattern, eye_color, ear_shape, ear_color,
--                    nose_color, body_shape, hair_tuft, markings[] },
--      interests: [code], equipment: { slot: item_code } }
create function public.save_main_pig(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid;
  a jsonb := coalesce(p -> 'appearance', '{}'::jsonb);
  traits text[] := coalesce(array(select jsonb_array_elements_text(coalesce(p -> 'secondary_traits', '[]'::jsonb))), '{}');
  marks text[] := coalesce(array(select jsonb_array_elements_text(coalesce(a -> 'markings', '[]'::jsonb))), '{}');
  wanted_status text := coalesce(p ->> 'status', 'active');
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'invalid_character'; end if;
  if wanted_status not in ('draft', 'active') then raise exception 'invalid_status'; end if;
  if jsonb_array_length(coalesce(p -> 'interests', '[]'::jsonb)) > 6 then raise exception 'too_many_interests'; end if;
  if not exists (select 1 from public.players where id = uid) then raise exception 'player_missing'; end if;

  -- One row per player. If two tabs race, the unique index makes the second one update the first one's row.
  insert into public.player_characters (player_id, name, breed_code, personality, status)
  values (uid, p ->> 'name', p ->> 'breed', p ->> 'personality', wanted_status)
  on conflict (player_id) where is_main and status <> 'retired' do nothing;
  select id into cid from public.player_characters where player_id = uid and is_main and status <> 'retired' for update;

  update public.player_characters set
    name = btrim(p ->> 'name'), nickname = nullif(btrim(p ->> 'nickname'), ''), biography = nullif(btrim(p ->> 'biography'), ''),
    pronouns = nullif(btrim(p ->> 'pronouns'), ''),
    birthday_month = (p ->> 'birthday_month')::smallint, birthday_day = (p ->> 'birthday_day')::smallint,
    breed_code = p ->> 'breed', personality = p ->> 'personality', secondary_traits = traits,
    favorite_food = nullif(btrim(p ->> 'favorite_food'), ''), favorite_color = p ->> 'favorite_color',
    favorite_place = nullif(btrim(p ->> 'favorite_place'), ''),
    -- a finished pig never goes back to being a draft
    status = case when status = 'active' then 'active' else wanted_status end,
    updated_at = now()
  where id = cid;

  insert into public.character_appearance as ca (character_id, primary_color, secondary_color, tertiary_color, coat_pattern,
    eye_color, ear_shape, ear_color, nose_color, body_shape, hair_tuft, markings)
  values (cid, a ->> 'primary_color', a ->> 'secondary_color', a ->> 'tertiary_color', a ->> 'coat_pattern', a ->> 'eye_color',
    a ->> 'ear_shape', a ->> 'ear_color', a ->> 'nose_color', a ->> 'body_shape', coalesce(a ->> 'hair_tuft', 'none'), marks)
  on conflict (character_id) do update set
    primary_color = excluded.primary_color, secondary_color = excluded.secondary_color, tertiary_color = excluded.tertiary_color,
    coat_pattern = excluded.coat_pattern, eye_color = excluded.eye_color, ear_shape = excluded.ear_shape,
    ear_color = excluded.ear_color, nose_color = excluded.nose_color, body_shape = excluded.body_shape,
    hair_tuft = excluded.hair_tuft, markings = excluded.markings,
    appearance_version = ca.appearance_version + 1, updated_at = now();

  delete from public.character_interests where character_id = cid;
  insert into public.character_interests (character_id, interest_code)
  select distinct cid, value from jsonb_array_elements_text(coalesce(p -> 'interests', '[]'::jsonb));

  insert into public.character_items (character_id, item_code, source)
  select cid, code, 'starter' from public.wardrobe_items where is_starter
  on conflict do nothing;

  -- Equipment: the foreign keys reject items the pig does not own and items in the wrong slot.
  delete from public.character_equipment where character_id = cid;
  insert into public.character_equipment (character_id, slot, item_code)
  select cid, key, value from jsonb_each_text(coalesce(p -> 'equipment', '{}'::jsonb)) where value is not null and value <> '';

  if nullif(btrim(p ->> 'display_name'), '') is not null then
    update public.players set display_name = left(btrim(p ->> 'display_name'), 40), updated_at = now() where id = uid;
  end if;
  return cid;
end $$;

-- Record which citizen in one of the player's own towns is their Main Pig. Safe to repeat.
create function public.link_main_pig_to_town(p_town uuid, p_citizen bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.towns where id = p_town and player_id = uid) then raise exception 'not_your_town'; end if;
  select id into cid from public.player_characters where player_id = uid and is_main and status = 'active';
  if cid is null then raise exception 'no_main_pig'; end if;
  insert into public.character_city_memberships (character_id, town_id, citizen_id)
  values (cid, p_town, p_citizen)
  on conflict (character_id, town_id) do update set citizen_id = excluded.citizen_id, status = 'active', updated_at = now();
end $$;

revoke all on function public.save_main_pig(jsonb), public.link_main_pig_to_town(uuid, bigint) from public, anon;
grant execute on function public.save_main_pig(jsonb), public.link_main_pig_to_town(uuid, bigint) to authenticated;

-- ---------- catalog rows ----------
insert into public.pig_breeds (code, name, description, fur_length, render, sort_order) values
  ('american', 'American', 'Short, smooth coat and a round, friendly shape.', 'short', '{"coat":"smooth"}', 1),
  ('abyssinian', 'Abyssinian', 'Swirly rosettes all over that make the coat stand up in tufts.', 'short', '{"coat":"rosettes"}', 2),
  ('teddy', 'Teddy', 'Dense, plush fur that stands straight out like a teddy bear.', 'short', '{"coat":"plush"}', 3),
  ('peruvian', 'Peruvian', 'Very long, straight hair with a fringe that falls over the face.', 'long', '{"coat":"long","fringe":true}', 4),
  ('silkie', 'Silkie', 'Long, silky hair that sweeps back from the face.', 'long', '{"coat":"long","swept":true}', 5),
  ('crested', 'Crested', 'A smooth coat with a single rosette on top of the head.', 'short', '{"coat":"smooth","crest":true}', 6),
  ('rex', 'Rex', 'Short, wavy fur and curly whiskers.', 'short', '{"coat":"wavy"}', 7),
  ('texel', 'Texel', 'Long ringlet curls all over.', 'long', '{"coat":"curls"}', 8),
  ('coronet', 'Coronet', 'Long hair swept back, with a crest on the head.', 'long', '{"coat":"long","swept":true,"crest":true}', 9),
  ('skinny', 'Skinny Pig', 'Mostly hairless, with a little fuzz on the nose and feet.', 'none', '{"coat":"hairless"}', 10);

insert into public.character_interest_catalog (code, name, sort_order) values
  ('painting', 'Painting', 1), ('music', 'Music', 2), ('gardening', 'Gardening', 3), ('cooking', 'Cooking', 4),
  ('shopping', 'Shopping', 5), ('business', 'Business', 6), ('investing', 'Investing', 7), ('exploring', 'Exploring', 8),
  ('decorating', 'Decorating', 9), ('sports', 'Sports', 10), ('reading', 'Reading', 11), ('fashion', 'Fashion', 12),
  ('mini_games', 'Mini-games', 13), ('farming', 'Farming', 14), ('socializing', 'Socializing', 15);

insert into public.wardrobe_items (code, name, slot, rarity, is_starter, sort_order) values
  ('bow', 'Bow', 'head', 'common', true, 1), ('sun_hat', 'Sun Hat', 'head', 'common', true, 2),
  ('beret', 'Beret', 'head', 'common', true, 3), ('flower_crown', 'Flower Crown', 'head', 'common', true, 4),
  ('crown', 'Crown', 'head', 'common', true, 5), ('party_hat', 'Party Hat', 'head', 'common', true, 6),
  ('glasses', 'Round Glasses', 'face', 'common', true, 7), ('sunglasses', 'Sunglasses', 'face', 'common', true, 8),
  ('scarf', 'Scarf', 'neck', 'common', true, 9), ('necklace', 'Necklace', 'neck', 'common', true, 10),
  ('bow_tie', 'Bow Tie', 'neck', 'common', true, 11),
  ('sweater', 'Sweater', 'body', 'common', true, 12), ('dress', 'Dress', 'body', 'common', true, 13),
  ('jacket', 'Jacket', 'body', 'common', true, 14), ('business_suit', 'Business Outfit', 'body', 'common', true, 15),
  ('pajamas', 'Pajamas', 'body', 'common', true, 16),
  ('backpack', 'Backpack', 'back', 'common', true, 17);
