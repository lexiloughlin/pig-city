-- Public links display a read-only city. Mail contents, carrier assignments and office accounts
-- belong to the owner even if an older or direct API client stored them inside a shared snapshot.
-- Redact only the returned copy. Keep accepted towns, stored shares, share UUIDs and versions intact.
-- Invalid mail-bearing containers fail closed in the public copy; valid object/array order and
-- all unrelated fields stay intact. Missing fields are not added to historical snapshots.
create or replace function public.get_shared_city(p_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name text;
  v_state jsonb;
  v_created_at timestamptz;
  v_path text[];
  v_private_key text;
  v_items jsonb;
  v_redacted jsonb;
begin
  select s.name, s.state, s.created_at into v_name, v_state, v_created_at
  from public.city_shares s where s.id = p_id;
  if not found then return null; end if;

  if jsonb_typeof(v_state) = 'object' then
    v_state := v_state - 'postV1';
    if jsonb_typeof(v_state -> 'park') not in ('object', 'null') then
      v_state := jsonb_set(v_state, '{park}', 'null'::jsonb, false);
    end if;
    for v_path, v_private_key in
      select * from (values
        (array['pigs'], 'mailRun'),
        (array['buildings'], 'post'),
        (array['city'], 'post'),
        (array['park', 'rides'], 'post')
      ) as paths(path, private_key)
    loop
      v_items := v_state #> v_path;
      if jsonb_typeof(v_items) = 'array' then
        select coalesce(jsonb_agg(
          case jsonb_typeof(item)
            when 'object' then item - v_private_key
            when 'array' then 'null'::jsonb
            else item
          end order by position), '[]'::jsonb)
        into v_redacted
        from jsonb_array_elements(v_items) with ordinality as entries(item, position);
        v_state := jsonb_set(v_state, v_path, v_redacted, false);
      elsif jsonb_typeof(v_items) <> 'null' then
        -- An object or scalar where a list belongs cannot represent a valid town collection.
        v_state := jsonb_set(v_state, v_path, 'null'::jsonb, false);
      end if;
    end loop;
  else
    -- A valid share is an object. An arbitrary JSON array could contain a private mail block.
    v_state := 'null'::jsonb;
  end if;

  return jsonb_build_object('name', v_name, 'state', v_state, 'created_at', v_created_at);
end;
$$;

revoke all on function public.get_shared_city(uuid) from public, anon, authenticated;
grant execute on function public.get_shared_city(uuid) to anon, authenticated;
comment on function public.get_shared_city(uuid) is 'Public lookup of one UUID-addressed read-only city snapshot, with owner-private mail and office state removed from the returned copy.';
