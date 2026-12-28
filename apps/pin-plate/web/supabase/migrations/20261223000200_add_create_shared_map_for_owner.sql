create or replace function public.create_shared_map_for_owner(
  p_owner_id uuid,
  p_slug text,
  p_title text,
  p_description text,
  p_criteria_type text,
  p_criteria_value text,
  p_cover_image_url text,
  p_places jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_shared_map public.shared_maps%rowtype;
  v_place_count integer;
begin
  if p_owner_id is null then
    raise exception 'shared_map_requires_owner';
  end if;

  if p_places is null or jsonb_typeof(p_places) <> 'array' then
    raise exception 'shared_map_requires_places';
  end if;

  v_place_count := jsonb_array_length(p_places);

  if v_place_count < 1 or v_place_count > 100 then
    raise exception 'shared_map_invalid_place_count';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_places) as snapshot(source_place_id uuid)
    where not exists (
      select 1
      from public.places as place
      where place.id = snapshot.source_place_id
        and place.user_id = p_owner_id
    )
  ) then
    raise exception 'shared_map_place_not_owned';
  end if;

  insert into public.shared_maps (
    owner_id,
    slug,
    title,
    description,
    criteria_type,
    criteria_value,
    place_count,
    cover_image_url
  )
  values (
    p_owner_id,
    p_slug,
    p_title,
    p_description,
    p_criteria_type,
    p_criteria_value,
    v_place_count,
    p_cover_image_url
  )
  returning * into v_shared_map;

  insert into public.shared_map_places (
    shared_map_id,
    source_place_id,
    kakao_place_id,
    place_name,
    address,
    lat,
    lng,
    status,
    tags,
    avg_rating,
    first_image,
    visit_count,
    sort_order
  )
  select
    v_shared_map.id,
    snapshot.source_place_id,
    snapshot.kakao_place_id,
    snapshot.place_name,
    snapshot.address,
    snapshot.lat,
    snapshot.lng,
    snapshot.status,
    coalesce(snapshot.tags, '{}'),
    snapshot.avg_rating,
    snapshot.first_image,
    snapshot.visit_count,
    snapshot.sort_order
  from jsonb_to_recordset(p_places) as snapshot(
    source_place_id uuid,
    kakao_place_id text,
    place_name text,
    address text,
    lat double precision,
    lng double precision,
    status text,
    tags text[],
    avg_rating double precision,
    first_image text,
    visit_count integer,
    sort_order integer
  );

  return to_jsonb(v_shared_map) || jsonb_build_object(
    'shared_map_places',
    (
      select jsonb_agg(to_jsonb(map_place) order by map_place.sort_order)
      from public.shared_map_places as map_place
      where map_place.shared_map_id = v_shared_map.id
    )
  );
end;
$$;

revoke execute on function public.create_shared_map_for_owner(
  uuid, text, text, text, text, text, text, jsonb
) from public, anon, authenticated;

grant execute on function public.create_shared_map_for_owner(
  uuid, text, text, text, text, text, text, jsonb
) to service_role;
