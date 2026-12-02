#!/usr/bin/env bash
# Applies the cloud-save migration and the Main Pig migration to a throwaway local PostgreSQL database and
# checks ownership, duplicate prevention and wardrobe rules. Needs a local PostgreSQL 15+ and a superuser psql.
# Usage: PSQL="psql -U postgres" scripts/test-main-pig-migration.sh
set -euo pipefail
PSQL=${PSQL:-psql}
DB=pigcity_mainpig_test
cd "$(dirname "$0")/.."
$PSQL -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { $PSQL -q -At -v ON_ERROR_STOP=1 -d $DB "$@" | { grep -v "^$" || true; }; }
run <<'SQL'
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as
  $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
grant usage on schema auth to anon, authenticated;
-- Supabase grants table access by default and relies on RLS; the Main Pig migration revokes its own tables.
alter default privileges in schema public grant all on tables to anon, authenticated;
SQL
run -f supabase/migrations/20261103000000_cloud_saves.sql
run -f supabase/migrations/20261126022048_add_player_profile_update_timestamp.sql
run -f supabase/migrations/20261202012227_main_pig_characters.sql
run <<'SQL'
\set alice '11111111-1111-1111-1111-111111111111'
\set bob '22222222-2222-2222-2222-222222222222'
insert into auth.users (id) values (:'alice'), (:'bob');
insert into public.players (id) values (:'alice'), (:'bob') on conflict do nothing;
insert into public.towns (id, player_id, state) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', :'alice', '{}'), ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', :'bob', '{}');

create function pg_temp.pig(n text, extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', n, 'breed', 'teddy', 'personality', 'creative', 'favorite_color', '#f4a7c0',
    'interests', jsonb_build_array('painting', 'fashion'), 'equipment', jsonb_build_object('head', 'bow', 'face', 'glasses'),
    'appearance', jsonb_build_object('primary_color', '#c96d2c', 'secondary_color', '#fbf6ee', 'tertiary_color', '#3d271b',
      'coat_pattern', 'two_tone', 'eye_color', '#0b0809', 'ear_shape', 'petal', 'ear_color', '#e0a08a',
      'nose_color', '#e07a7a', 'body_shape', 'classic', 'markings', jsonb_build_array('blaze'))) || extra $$;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not like '%' || want || '%' then raise exception 'wrong error for [%]: %', q, sqlerrm; end if; return;
  end;
  raise exception 'expected failure but succeeded: %', q;
end $$;
create function pg_temp.eq(got bigint, want bigint, label text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if; end $$;

-- signed out: nothing works
set role anon;
select pg_temp.fails($q$select public.save_main_pig('{}')$q$, 'permission denied');
select pg_temp.eq((select count(*) from public.pig_breeds), 10, 'anon reads breed catalog');
reset role;

-- Alice creates, repeats and edits: always one row, stable id
set role authenticated; set request.jwt.claim.sub = :'alice';
select public.save_main_pig(pg_temp.pig('Biscuit')) as id1 \gset
select public.save_main_pig(pg_temp.pig('Biscuit')) as id2 \gset
select public.save_main_pig(pg_temp.pig('Biscuit II', '{"display_name":"Alice Example","equipment":{"head":"crown"}}')) as id3 \gset
select pg_temp.eq((:'id1' = :'id2' and :'id2' = :'id3')::int, 1, 'character id is stable across saves');
select pg_temp.eq((select count(*) from public.player_characters), 1, 'one Main Pig after three saves');
select pg_temp.eq((select appearance_version from public.character_appearance), 3, 'appearance version counts saves');
select pg_temp.eq((select count(*) from public.character_equipment), 1, 'equipment replaced');
select pg_temp.eq((select count(*) from public.character_items), 17, 'starter items granted once');
select pg_temp.eq((select count(*) from public.character_interests), 2, 'interests saved');
select pg_temp.eq((select count(*) from public.players where display_name = 'Alice Example'), 1, 'display name saved separately');
-- rules
select pg_temp.fails($q$select public.save_main_pig(pg_temp.pig('X', '{"equipment":{"head":"glasses"}}'))$q$, 'foreign key');
select pg_temp.fails($q$select public.save_main_pig(pg_temp.pig('X', '{"breed":"dragon"}'))$q$, 'foreign key');
select pg_temp.fails($q$select public.save_main_pig(pg_temp.pig('X', '{"personality":"evil"}'))$q$, 'check');
select pg_temp.fails($q$select public.save_main_pig(pg_temp.pig('   '))$q$, 'check');
select pg_temp.fails($q$insert into public.character_items (character_id, item_code) select id, 'crown' from public.player_characters$q$, 'permission denied');
select pg_temp.fails($q$update public.player_characters set name = 'hacked'$q$, 'permission denied');
select pg_temp.eq((select count(*) from public.player_characters where name = 'Biscuit II'), 1, 'failed saves changed nothing');
-- towns
select public.link_main_pig_to_town('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 7);
select public.link_main_pig_to_town('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 7);
select pg_temp.eq((select count(*) from public.character_city_memberships), 1, 'one membership per town');
select pg_temp.fails($q$select public.link_main_pig_to_town('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$q$, 'not_your_town');

-- Bob sees none of Alice's data and cannot touch it
set request.jwt.claim.sub = :'bob';
select pg_temp.eq((select count(*) from public.player_characters), 0, 'Bob cannot read Alice''s character');
select pg_temp.eq((select count(*) from public.character_appearance) + (select count(*) from public.character_items)
  + (select count(*) from public.character_city_memberships), 0, 'Bob cannot read Alice''s details');
select pg_temp.fails($q$select public.link_main_pig_to_town('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$q$, 'no_main_pig');
select public.save_main_pig(pg_temp.pig('Bobby', '{"status":"draft"}'));
select pg_temp.fails($q$select public.link_main_pig_to_town('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1)$q$, 'no_main_pig');
select public.save_main_pig(pg_temp.pig('Bobby'));
select public.save_main_pig(pg_temp.pig('Bobby', '{"status":"draft"}'));
select pg_temp.eq((select count(*) from public.player_characters where status = 'active'), 1, 'a finished pig stays finished');
reset role;
select pg_temp.eq((select count(*) from public.player_characters), 2, 'two players, two pigs');
select pg_temp.eq((select count(*) from public.towns where state = '{}'), 2, 'towns untouched');
SQL
$PSQL -q -d postgres -c "drop database $DB"
echo "PASS Main Pig migration: ownership, one pig per player, stable id, wardrobe rules, town linking, towns untouched"
