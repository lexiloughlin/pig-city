-- City Journey v3. Keep reward, objective and town identities.
do $journey$
begin
  if (select count(*) from public.city_level_definitions where definition_version=2 and
    ((level_number<=11 and status='active') or (level_number between 12 and 20 and status='defined') or (level_number>20 and status='planned'))) <> 50
    or (select count(*) from public.city_level_requirements where level_number between 12 and 20 and metric is null) <> 38
  then raise exception 'Expected City Journey v2'; end if;
  update public.city_level_requirements r
  set metric=v.metric, params=v.params, target=v.target, counts_for_assessment=v.assess, label=v.label, hint=v.hint
  from (values
    ('L12.1', 'population', '{}'::jsonb, 32, true, 'Reach 32 residents', ''),
    ('L12.2', 'employed', '{}'::jsonb, 18, true, 'Give 18 residents jobs', ''),
    ('L12.3', 'building_count', '{"types":["factory"]}'::jsonb, 1, true, 'Open a Hay Factory', ''),
    ('L12.4', 'stat', '{"key":"jobPay"}'::jsonb, 9000, true, 'Earn 9,000 coins in wages', ''),
    ('L13.1', 'population', '{}'::jsonb, 36, true, 'Reach 36 residents', ''),
    ('L13.2', 'building_count', '{"types":["office","finoffice"]}'::jsonb, 1, true, 'Open an office', ''),
    ('L13.3', 'employed', '{}'::jsonb, 22, true, 'Employ 22 residents', ''),
    ('L13.4', 'list_total', '{"paths":[["hoods","home"],["hoods","city"]]}'::jsonb, 3, true, 'Plan three neighborhoods', ''),
    ('L14.1', 'population', '{}'::jsonb, 40, true, 'Reach 40 residents', ''),
    ('L14.2', 'distinct_types', '{"types":["tokiramen","mochibakery","wheekcoffee","misomarket","wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar"]}'::jsonb, 3, true, 'Open three kinds of downtown shops', 'Open different restaurants, shops or leisure venues in Job City.'),
    ('L14.3', 'stat', '{"key":"custPay"}'::jsonb, 300, true, 'Earn 300 coins from customers', ''),
    ('L14.4', 'list_total', '{"paths":[["roads","home"],["roads","city"]]}'::jsonb, 60, true, 'Pave 60 road tiles', ''),
    ('L15.1', 'population', '{}'::jsonb, 45, true, 'Reach 45 residents', ''),
    ('L15.2', 'list_total', '{"paths":[["islands","home"],["islands","city"]]}'::jsonb, 1, true, 'Raise an island', ''),
    ('L15.3', 'building_count', '{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 15, true, 'Open 15 businesses', ''),
    ('L15.4', 'distinct_types', '{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 8, true, 'Run eight kinds of business', ''),
    ('L15.5', 'employed', '{}'::jsonb, 28, true, 'Employ 28 residents', ''),
    ('L16.1', 'population', '{}'::jsonb, 50, true, 'Reach 50 residents', ''),
    ('L16.2', 'building_count', '{"types":["pcse"]}'::jsonb, 1, true, 'Build the PCSE Tower', ''),
    ('L16.3', 'requests_done', '{}'::jsonb, 20, false, 'Complete 20 town requests', ''),
    ('L16.4', 'stat', '{"key":"jobPay"}'::jsonb, 15000, true, 'Earn 15,000 coins in wages', ''),
    ('L17.1', 'population', '{}'::jsonb, 55, true, 'Reach 55 residents', ''),
    ('L17.2', 'building_count', '{"types":["adamlaw"]}'::jsonb, 1, true, 'Open Adam & Associates', ''),
    ('L17.3', 'employed', '{}'::jsonb, 35, true, 'Employ 35 residents', ''),
    ('L17.4', 'happiness_avg', '{}'::jsonb, 75, false, 'Reach 75 average happiness', ''),
    ('L18.1', 'population', '{}'::jsonb, 60, true, 'Reach 60 residents', ''),
    ('L18.2', 'building_count', '{"types":["bbb"]}'::jsonb, 1, true, 'Build Bron Corp Tower', ''),
    ('L18.3', 'goals_done', '{}'::jsonb, 22, true, 'Earn 22 goal badges', ''),
    ('L18.4', 'list_total', '{"paths":[["hoods","home"],["hoods","city"]]}'::jsonb, 5, true, 'Plan five neighborhoods', ''),
    ('L19.1', 'population', '{}'::jsonb, 68, true, 'Reach 68 residents', ''),
    ('L19.2', 'building_count', '{"types":["squealtopia"]}'::jsonb, 1, true, 'Build Squealtopia HQ', ''),
    ('L19.3', 'list_total', '{"paths":[["park","rides"]]}'::jsonb, 5, true, 'Place five park attractions or facilities', ''),
    ('L19.4', 'list_total', '{"paths":[["islands","home"],["islands","city"]]}'::jsonb, 2, true, 'Have 2 islands', ''),
    ('L20.1', 'population', '{}'::jsonb, 75, true, 'Reach 75 residents', ''),
    ('L20.2', 'list_total', '{"paths":[["islands","home"],["islands","city"]]}'::jsonb, 3, true, 'Have 3 islands', ''),
    ('L20.3', 'employed', '{}'::jsonb, 45, true, 'Employ 45 residents', ''),
    ('L20.4', 'goals_done', '{}'::jsonb, 28, true, 'Earn 28 goal badges', ''),
    ('L20.5', 'distinct_types', '{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb, 12, true, 'Run twelve kinds of business', '')
  ) v(key,metric,params,target,assess,label,hint)
  where r.requirement_key=v.key and r.level_number between 12 and 20;
  if exists(select 1 from public.city_level_requirements where level_number between 12 and 20 and metric is null)
    then raise exception 'Missing objective'; end if;
  update public.city_unlockables set level_number=14 where unlock_key='mechanic:islands';
  insert into public.city_unlockables (unlock_key,kind,content_key,level_number) values
    ('mechanic:sister_towns','mechanic','sister_towns',19),
    ('mechanic:vacation','mechanic','vacation',20);
  update public.city_level_definitions set definition_version=3,
    status=case when level_number between 12 and 20 then 'active' else status end;
end $journey$;

create table public.city_life_catalog (
  building_type text primary key,
  name text not null unique,
  category text not null check (category in ('housing','park','dining','concert','leisure')),
  unlock_level smallint not null references public.city_level_definitions(level_number),
  cost integer not null check(cost>0),
  job_title text, opens smallint not null check(opens between 0 and 23),
  closes smallint not null check(closes between 1 and 24),
  spend smallint not null check(spend>=0),
  program text[] not null,
  facade text not null,
  created_at timestamptz not null default now()
);
create table public.city_home_levels (
  building_type text not null, level smallint not null check (level between 1 and 3),
  beds smallint not null check(beds>0), rooms smallint not null check(rooms>0),
  created_at timestamptz not null default now(), primary key(building_type,level)
);
alter table public.city_life_catalog enable row level security;
alter table public.city_home_levels enable row level security;
revoke all on public.city_life_catalog, public.city_home_levels from public,anon,authenticated;
grant select on public.city_life_catalog, public.city_home_levels to anon,authenticated;
create policy city_life_read on public.city_life_catalog for select to anon,authenticated using (true);
create policy home_levels_read on public.city_home_levels for select to anon,authenticated using (true);
insert into public.city_life_catalog(building_type,name,category,unlock_level,cost,job_title,opens,closes,spend,program,facade) values
  ('cloverflats', 'Clover Court Apartments', 'housing', 10, 160, null, 0, 24, 0, array['12 / 18 / 24 beds'], '#83aaa1'),
  ('skygardens', 'Sky Garden Residences', 'housing', 15, 340, null, 0, 24, 0, array['18 / 27 / 36 beds'], '#698cb2'),
  ('wheekbar', 'The Tipsy Cavy', 'dining', 13, 110, 'Mixologist', 17, 2, 5, array['Cucumber fizz','Berry spritz','Mint cooler'], '#92658b'),
  ('slicehouse', 'Poki’s Pizza', 'dining', 11, 65, 'Pizza chef', 11, 23, 3, array['Tomato slice','Garden pie','Garlic knots'], '#d4634c'),
  ('tacotrail', 'Taco Trail', 'dining', 12, 70, 'Taco chef', 11, 22, 3, array['Corn tacos','Pepper bowls','Cilantro rice'], '#eda638'),
  ('brunchburrow', 'The Brunch Burrow', 'dining', 10, 65, 'Brunch cook', 6, 15, 3, array['Pancakes','Berry waffles','Fruit cups'], '#dd9684'),
  ('basilbistro', 'Basil & Bowties', 'dining', 14, 115, 'Pasta chef', 16, 23, 5, array['Pesto bows','Tomato ravioli','Herb bread'], '#629171'),
  ('dumplingden', 'Miso’s Dumpling Den', 'dining', 12, 85, 'Dumpling chef', 10, 21, 4, array['Veggie buns','Mushroom dumplings','Noodles'], '#c96368'),
  ('gelatogrove', 'Gelato Grove', 'dining', 11, 55, 'Scooper', 12, 22, 2, array['Peach sorbet','Berry swirl','Mint ice'], '#c792bb'),
  ('rooftoptea', 'Cloud Nine Tea Room', 'dining', 16, 145, 'Tea host', 9, 18, 5, array['Jasmine tea','Scones','Tiny sandwiches'], '#758cb9'),
  ('citygreen', 'Cavy Central Park', 'park', 10, 65, 'Gardener', 5, 22, 0, array['Walking loop and gardens'], '#67a46c'),
  ('riversidewalk', 'Willow Promenade', 'park', 14, 55, 'Park ranger', 5, 23, 0, array['Tree-lined walking loop'], '#559990'),
  ('concertlawn', 'Wheekfest Concert Lawn', 'concert', 16, 175, 'Performer', 18, 23, 6, array['Sunset concert','Evening encore'], '#7765ac'),
  ('cinemaclub', 'Popcorn Picture House', 'leisure', 13, 125, 'Projectionist', 13, 24, 4, array['Matinee','Late show'], '#ad5167'),
  ('booknook', 'Paperback Plaza', 'leisure', 11, 70, 'Bookseller', 9, 20, 2, array['Book club','New releases'], '#927660'),
  ('citymuseum', 'Museum of Cavy History', 'leisure', 15, 150, 'Curator', 9, 18, 4, array['City archives','Fossil gallery'], '#bb9563'),
  ('rollerbowl', 'Bowling Burrow', 'leisure', 17, 155, 'Lane host', 12, 24, 4, array['Open lanes','League night'], '#5884a2'),
  ('fitnessloft', 'Zoomies Fitness Club', 'leisure', 12, 90, 'Trainer', 5, 22, 3, array['Stretch class','Spin studio'], '#579990'),
  ('flowermart', 'Petal Street Market', 'leisure', 10, 60, 'Florist', 7, 19, 2, array['Tulips','Daisy bouquets'], '#c87893'),
  ('jazzcellar', 'Blueberry Jazz Club', 'concert', 18, 185, 'Bandleader', 19, 1, 6, array['Jazz trio','Midnight set'], '#565789');
insert into public.city_home_levels(building_type,level,beds,rooms) values
  ('hutch', 1, 4, 5),
  ('hutch', 2, 8, 6),
  ('hutch', 3, 12, 9),
  ('beachhome', 1, 4, 5),
  ('beachhome', 2, 8, 6),
  ('beachhome', 3, 12, 9),
  ('townhouse', 1, 4, 5),
  ('townhouse', 2, 8, 6),
  ('townhouse', 3, 12, 9),
  ('cloverflats', 1, 12, 5),
  ('cloverflats', 2, 18, 6),
  ('cloverflats', 3, 24, 9),
  ('skygardens', 1, 18, 5),
  ('skygardens', 2, 27, 6),
  ('skygardens', 3, 36, 9);
insert into public.city_unlockables(unlock_key,kind,content_key,level_number)
select 'building:'||building_type,'building',building_type,unlock_level from public.city_life_catalog;
update public.city_level_requirements set params='{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb where requirement_key='L6.4';
update public.city_level_requirements set params='{"types":["artstudio","artgallery","resorthotel","casino","resortpool","showstage","lighthouse","marina","seafoodshop","cafe","salon","toys","haymill","sizzle-hotpot","lantern-night-market","popcorn-kiosk","clover-produce-stand","diner","police","fire","post","furniture","clothes","store","library","school","bank","office","factory","market","sushi","dealer","pcse","bbb","squealtopia","finoffice","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","ct_hayfuturesbank","ct_wheekcapital","ct_squeaklaw","ct_carrotinsurance","ct_cavytrust","ct_pelletlogistics","ct_timothytech","ct_masakiinvest","ct_oxbowrealty","ct_parsleypharma","ct_whiskermedia","ct_burrowmortgage","ct_veggiewheekfoods","ct_hutchholdings","ct_bronsonenergy","ct_nibbleanalytics","ct_cheekycloud","ct_haystackexchange","ct_guineagrid","ct_snoutconsulting","ct_adampartners","ct_popcornlabs","ct_lettucelogistics","ct_cozycavyreit","ct_pokepayments","ct_tokitelecom","ct_mochiventures","ct_misosoupfoods","ct_pigcivictower","ct_pigcitycapital","wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","citygreen","riversidewalk","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar"]}'::jsonb where requirement_key='L11.2';
update public.city_xp_sources set definition_version=3, params='{"types":["hutch","townhouse","beachhome","cloverflats","skygardens"]}'::jsonb where source_key='homes';
update public.city_xp_sources set definition_version=3, params='{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb where source_key='businesses';
update public.city_xp_sources set definition_version=3, params='{"types":["wheekbar","slicehouse","tacotrail","brunchburrow","basilbistro","dumplingden","gelatogrove","rooftoptea","concertlawn","cinemaclub","booknook","citymuseum","rollerbowl","fitnessloft","flowermart","jazzcellar","cafe","salon","toys","store","diner","popcorn-kiosk","clover-produce-stand","post","furniture","clothes","bank","haymill","artstudio","artgallery","playarcade","roller","sizzle-hotpot","lantern-night-market","office","factory","market","sushi","dealer","finoffice","pcse","bbb","bronsonbank","adamlaw","tokiramen","mochibakery","misomarket","wheekcoffee","warehouse","squealtopia","resorthotel","casino","resortpool","showstage"]}'::jsonb where source_key='business_variety';

-- Preserve the rest of the deployed functions, including authorization and replay checks.
do $update$
declare
  src text := pg_get_functiondef('pigcity_private.city_metric(jsonb,text,jsonb,integer,jsonb)'::regprocedure);
  old_sql text := $old$select coalesce(pg_catalog.sum((array[4, 6, 8])[b.lvl]), 0) into v_number from pigcity_private.city_buildings(p_state) b
        where b.place = 1 and b.building_type = 'hutch';$old$;
begin
  if strpos(src,old_sql)=0 then raise exception 'Unexpected housing metric'; end if;
  execute replace(src,old_sql,$new$select coalesce(sum(case
        when b.place=1 and b.building_type in ('hutch','beachhome','townhouse') then (array[4,8,12])[b.lvl]
        when b.place=2 and b.building_type='cloverflats' then (array[12,18,24])[b.lvl]
        when b.place=2 and b.building_type='skygardens' then (array[18,27,36])[b.lvl]
        else 0 end),0) into v_number from pigcity_private.city_buildings(p_state) b;$new$);
end $update$;

do $homes$
declare
  fn regprocedure := to_regprocedure('public.assign_town_household(uuid,integer,uuid,uuid,uuid,text)');
  src text;
  pair text[];
begin
  if fn is null then return; end if;
  src := pg_get_functiondef(fn);
  foreach pair slice 1 in array array[
    [$a$end) as buildings(b)
  where b ->> 'trackingId' = p_property_tracking_id::text;$a$,
     $b$end || coalesce((select jsonb_agg(item) from jsonb_array_elements(case when jsonb_typeof(v_town.state -> 'city')='array' then v_town.state -> 'city' else '[]'::jsonb end) item
      where item ->> 'type' in ('cloverflats','skygardens')), '[]'::jsonb)) as buildings(b)
  where b ->> 'trackingId' = p_property_tracking_id::text;$b$],
    [$a$not in ('hutch', 'beachhome', 'pigmansion', 'lexi-cottage')$a$,
     $b$not in ('hutch', 'beachhome', 'townhouse', 'cloverflats', 'skygardens', 'pigmansion', 'lexi-cottage')$b$],
    [$a$else case v_level when 1 then 4 when 2 then 6 else 8 end$a$,
     $b$when v_building ->> 'type'='cloverflats' then (array[12,18,24])[v_level]
    when v_building ->> 'type'='skygardens' then (array[18,27,36])[v_level]
    else (array[4,8,12])[v_level]$b$],
    [$a$if v_building ->> 'type' in ('hutch', 'beachhome') then$a$,
     $b$if v_building ->> 'type' in ('hutch','beachhome','townhouse','cloverflats','skygardens') then$b$]
  ] loop
    if strpos(src,pair[1])=0 then raise exception 'Unexpected household function'; end if;
    src:=replace(src,pair[1],pair[2]);
  end loop;
  execute src;
end $homes$;
