-- Lexi founder character preset: immutable shared definition, optional account character association,
-- wardrobe grants, and append-only selection history. The established Main Pig account ID and town
-- citizen membership stay unchanged. No towns or saves are rewritten. Account-level changes have wall
-- time only, no artificial simulation timestamp. The existing authorized save_main_pig RPC is the writer.

create table public.character_presets (
  code text primary key check (code ~ '^[a-z0-9_]{2,40}$'),
  display_name text not null check (length(display_name) between 1 and 60),
  definition_version integer not null check (definition_version > 0),
  role_title text not null check (length(role_title) between 1 and 80),
  favorite_color_name text not null check (length(favorite_color_name) between 1 and 40),
  favorite_flower text not null check (length(favorite_flower) between 1 and 80),
  dream text not null check (length(dream) between 1 and 120),
  signature_dialogue text not null check (length(signature_dialogue) between 1 and 120),
  personality_notes text[] not null check (cardinality(personality_notes) between 1 and 12),
  business_skill_name text not null check (length(business_skill_name) between 1 and 80),
  business_productivity_bps integer not null check (business_productivity_bps between 0 and 10000),
  default_config jsonb not null check (jsonb_typeof(default_config) = 'object'),
  created_at timestamptz not null default now()
);
comment on table public.character_presets is 'Versioned character template, shared read-only. Actual player profile fields and appearance remain in the existing character tables.';
comment on column public.character_presets.business_productivity_bps is 'Productivity rate bonus in basis points for explicitly managed businesses, subject to the validated management contract.';

alter table public.player_characters add column preset_code text references public.character_presets(code);
create index player_characters_preset_idx on public.player_characters (preset_code) where preset_code is not null;

create table public.character_preset_wardrobe (
  preset_code text not null references public.character_presets(code),
  item_code text not null,
  slot text not null,
  primary key (preset_code, item_code),
  unique (preset_code, slot),
  foreign key (item_code, slot) references public.wardrobe_items(code, slot)
);

create table public.character_preset_history (
  change_id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.player_characters(id) on delete cascade,
  changed_by uuid not null references public.players(id) on delete cascade,
  previous_preset_code text references public.character_presets(code),
  preset_code text references public.character_presets(code),
  changed_at timestamptz not null default now(),
  check (previous_preset_code is distinct from preset_code)
);
create index character_preset_history_character_time_idx on public.character_preset_history(character_id, changed_at desc, change_id);

alter table public.character_presets enable row level security;
alter table public.character_preset_wardrobe enable row level security;
alter table public.character_preset_history enable row level security;
revoke all on public.character_presets, public.character_preset_wardrobe, public.character_preset_history from public, anon, authenticated;
grant select on public.character_presets, public.character_preset_wardrobe to anon, authenticated;
grant select on public.character_preset_history to authenticated;
create policy character_presets_read on public.character_presets for select to anon, authenticated using (true);
create policy character_preset_wardrobe_read on public.character_preset_wardrobe for select to anon, authenticated using (true);
create policy character_preset_history_owner_read on public.character_preset_history for select to authenticated
  using (changed_by = (select auth.uid()) and exists (
    select 1 from public.player_characters c where c.id = character_id and c.player_id = (select auth.uid())
  ));

insert into public.character_presets
  (code, display_name, definition_version, role_title, favorite_color_name, favorite_flower, dream,
   signature_dialogue, personality_notes, business_skill_name, business_productivity_bps, default_config)
values ('lexi_founder_v1', 'Lexi Loughlin', 1, 'Founder & Mayor of Pig City', 'Ballet slipper pink', 'Pink hydrangeas',
  'Build the happiest guinea pig city', 'wait omg i have another idea',
  array['Ambitious','Creative','Affectionate','Occasionally dramatic','Perfectionist','Loves alone time','Loves decorating and new projects'],
  'Business Genius', 1000,
  '{"preset_code":"lexi_founder_v1","name":"Lexi Loughlin","nickname":"Lexi","biography":"An ambitious, creative and affectionate founder who loves decorating, peaceful alone time and dreaming up new projects.","pronouns":"","birthday_month":9,"birthday_day":28,"breed":"silkie","personality":"ambitious","secondary_traits":["creative","friendly"],"favorite_food":"Strawberries","favorite_color":"#f7c6d9","favorite_place":"Home office","appearance":{"primary_color":"#e9d4a8","secondary_color":"#fff5e6","tertiary_color":"#f8e8c8","coat_pattern":"two_tone","eye_color":"#4a2c1a","ear_shape":"petal","ear_color":"#f2c9b8","nose_color":"#f0a8a0","body_shape":"round","hair_tuft":"swoop","markings":["blaze","chin"]},"interests":["business","decorating","painting","music","reading","fashion"],"equipment":{"head":"lexi_satin_bow","neck":"lexi_gold_cross","body":"lexi_gingham_dress","back":"lexi_pearl_handbag"}}'::jsonb);

insert into public.wardrobe_items (code, name, slot, rarity, price_coins, is_starter, unlock_rule, sort_order) values
  ('lexi_satin_bow', 'Pale Pink Satin Bow', 'head', 'common', 0, false, 'lexi_founder_v1', 18),
  ('lexi_gold_cross', 'Tiny Gold Cross Necklace', 'neck', 'common', 0, false, 'lexi_founder_v1', 19),
  ('lexi_gingham_dress', 'Pink Gingham Dress', 'body', 'common', 0, false, 'lexi_founder_v1', 20),
  ('lexi_pearl_handbag', 'Pearl Handbag', 'back', 'common', 0, false, 'lexi_founder_v1', 21);
insert into public.character_preset_wardrobe (preset_code, item_code, slot) values
  ('lexi_founder_v1', 'lexi_satin_bow', 'head'), ('lexi_founder_v1', 'lexi_gold_cross', 'neck'),
  ('lexi_founder_v1', 'lexi_gingham_dress', 'body'), ('lexi_founder_v1', 'lexi_pearl_handbag', 'back');

create or replace function public.save_main_pig(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid;
  previous_preset text;
  wanted_preset text;
  wanted_equipment jsonb := coalesce(p -> 'equipment', '{}'::jsonb);
  retained_equipment jsonb;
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
  select id, preset_code into cid, previous_preset from public.player_characters
  where player_id = uid and is_main and status <> 'retired' for update;

  -- A missing field is an older client, so preserve the existing selection. Explicit null removes it.
  wanted_preset := previous_preset;
  if p ? 'preset_code' then
    if jsonb_typeof(p -> 'preset_code') = 'null' then
      wanted_preset := null;
    elsif jsonb_typeof(p -> 'preset_code') = 'string' and exists (
      select 1 from public.character_presets where code = p ->> 'preset_code'
    ) then
      wanted_preset := p ->> 'preset_code';
    else raise exception 'invalid_character_preset';
    end if;
  elsif wanted_preset is not null and jsonb_typeof(wanted_equipment) = 'object' then
    -- Old editors cannot recognize these wardrobe codes. Keep the previously equipped preset items
    -- unless that editor explicitly supplies an alternative item in the same slot.
    select coalesce(jsonb_object_agg(e.slot, e.item_code), '{}'::jsonb) into retained_equipment
    from public.character_equipment e
    join public.character_preset_wardrobe w on w.preset_code = wanted_preset
      and w.slot = e.slot and w.item_code = e.item_code
    where e.character_id = cid;
    wanted_equipment := retained_equipment || wanted_equipment;
  end if;


  update public.player_characters set
    name = btrim(p ->> 'name'), nickname = nullif(btrim(p ->> 'nickname'), ''), biography = nullif(btrim(p ->> 'biography'), ''),
    pronouns = nullif(btrim(p ->> 'pronouns'), ''),
    birthday_month = (p ->> 'birthday_month')::smallint, birthday_day = (p ->> 'birthday_day')::smallint,
    breed_code = p ->> 'breed', personality = p ->> 'personality', secondary_traits = traits,
    favorite_food = nullif(btrim(p ->> 'favorite_food'), ''), favorite_color = p ->> 'favorite_color',
    favorite_place = nullif(btrim(p ->> 'favorite_place'), ''),
    preset_code = wanted_preset,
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

  -- Preset items are free appearance grants. Their existing ownership key makes retries idempotent.
  insert into public.character_items (character_id, item_code, source)
  select cid, item_code, 'starter' from public.character_preset_wardrobe where preset_code = wanted_preset
  on conflict do nothing;

  if previous_preset is distinct from wanted_preset then
    insert into public.character_preset_history (character_id, changed_by, previous_preset_code, preset_code)
    values (cid, uid, previous_preset, wanted_preset);
  end if;

  -- Equipment: the foreign keys reject items the pig does not own and items in the wrong slot.
  delete from public.character_equipment where character_id = cid;
  insert into public.character_equipment (character_id, slot, item_code)
  select cid, key, value from jsonb_each_text(wanted_equipment) where value is not null and value <> '';

  if nullif(btrim(p ->> 'display_name'), '') is not null then
    update public.players set display_name = left(btrim(p ->> 'display_name'), 40), updated_at = now() where id = uid;
  end if;
  return cid;
end $$;

revoke all on function public.save_main_pig(jsonb) from public, anon;
grant execute on function public.save_main_pig(jsonb) to authenticated;

-- Bind only an actual character citizen in the accepted checkpoint. A retry after the next successful
-- checkpoint save can record a device-local character once its account UUID has been reconciled.
create or replace function public.link_main_pig_to_town(p_town uuid, p_citizen bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  cid uuid;
  checkpoint jsonb;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select state into checkpoint from public.towns where id = p_town and player_id = uid for share;
  if not found then raise exception 'not_your_town'; end if;
  select id into cid from public.player_characters where player_id = uid and is_main and status = 'active';
  if cid is null then raise exception 'no_main_pig'; end if;
  if not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(checkpoint -> 'pigs') = 'array' then checkpoint -> 'pigs' else '[]'::jsonb end) pig
    where jsonb_typeof(pig -> 'id') = 'number' and pig -> 'id' = to_jsonb(p_citizen)
      and pig ->> 'mainPig' = cid::text
  ) then raise exception 'citizen_not_linked_to_character'; end if;
  insert into public.character_city_memberships (character_id, town_id, citizen_id)
  values (cid, p_town, p_citizen)
  on conflict (character_id, town_id) do update set citizen_id = excluded.citizen_id, status = 'active', updated_at = now()
  where public.character_city_memberships.citizen_id is distinct from excluded.citizen_id
     or public.character_city_memberships.status <> 'active';
end $$;
revoke all on function public.link_main_pig_to_town(uuid, bigint) from public, anon;
grant execute on function public.link_main_pig_to_town(uuid, bigint) to authenticated;
