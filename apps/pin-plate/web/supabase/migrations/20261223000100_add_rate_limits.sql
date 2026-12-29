create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  request_count integer not null,
  expires_at timestamptz not null,
  primary key (key, window_start)
);

create index rate_limits_expires_at_idx on public.rate_limits (expires_at);

alter table public.rate_limits enable row level security;

revoke all on table public.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.rate_limits to service_role;

-- p_limits: [{ "key": text, "limit": int, "window_seconds": int }, ...]
-- Consumes one request from every limit, or from none of them.
create function public.consume_rate_limits(p_limits jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_item jsonb;
  v_bucket record;
  v_window_start timestamptz;
  v_request_count integer;
begin
  if p_limits is null or pg_catalog.jsonb_typeof(p_limits) <> 'array' then
    raise exception 'p_limits must be an array' using errcode = '22023';
  end if;

  if pg_catalog.jsonb_array_length(p_limits) not between 1 and 10 then
    raise exception 'p_limits must contain 1 to 10 limits' using errcode = '22023';
  end if;

  for v_item in select value from pg_catalog.jsonb_array_elements(p_limits) loop
    if pg_catalog.jsonb_typeof(v_item) <> 'object'
      or pg_catalog.jsonb_typeof(v_item -> 'key') is distinct from 'string'
      or pg_catalog.jsonb_typeof(v_item -> 'limit') is distinct from 'number'
      or pg_catalog.jsonb_typeof(v_item -> 'window_seconds') is distinct from 'number'
    then
      raise exception 'invalid rate limit entry' using errcode = '22023';
    end if;

    if pg_catalog.length(v_item ->> 'key') not between 1 and 200
      or (v_item ->> 'limit')::numeric <> pg_catalog.trunc((v_item ->> 'limit')::numeric)
      or (v_item ->> 'limit')::numeric not between -2147483648 and 2147483647
      or (v_item ->> 'window_seconds')::numeric
        <> pg_catalog.trunc((v_item ->> 'window_seconds')::numeric)
      or (v_item ->> 'window_seconds')::numeric not between 1 and 604800
    then
      raise exception 'invalid rate limit value' using errcode = '22023';
    end if;
  end loop;

  -- The one minute grace keeps this away from rows a concurrent call may still use.
  delete from public.rate_limits
  where (key, window_start) in (
    select expired.key, expired.window_start
    from public.rate_limits as expired
    where expired.expires_at < v_now - interval '1 minute'
    order by expired.expires_at
    limit 20
    for update skip locked
  );

  begin
    -- The window length is part of the stored key, because windows of different
    -- lengths can start at the same instant. Sorted order avoids deadlocks.
    for v_bucket in
      select entries.bucket_key, entries.max_count, entries.window_seconds
      from (
        select
          (item ->> 'key') || '|' || ((item ->> 'window_seconds')::numeric::integer) as bucket_key,
          (item ->> 'limit')::numeric::integer as max_count,
          (item ->> 'window_seconds')::numeric::integer as window_seconds
        from pg_catalog.jsonb_array_elements(p_limits) as elements(item)
      ) as entries
      order by entries.bucket_key collate "C"
    loop
      if v_bucket.max_count <= 0 then
        raise exception 'rate limited' using errcode = 'RL001';
      end if;

      v_window_start := pg_catalog.to_timestamp(
        pg_catalog.floor(extract(epoch from v_now) / v_bucket.window_seconds)
          * v_bucket.window_seconds
      );

      insert into public.rate_limits as current_limit
        (key, window_start, request_count, expires_at)
      values (
        v_bucket.bucket_key,
        v_window_start,
        1,
        v_window_start + pg_catalog.make_interval(secs => v_bucket.window_seconds)
      )
      on conflict (key, window_start) do update
        set request_count = current_limit.request_count + 1
        where current_limit.request_count < v_bucket.max_count
      returning current_limit.request_count into v_request_count;

      if not found then
        raise exception 'rate limited' using errcode = 'RL001';
      end if;
    end loop;
  exception
    when sqlstate 'RL001' then
      return false;
  end;

  return true;
end;
$$;

revoke all on function public.consume_rate_limits(jsonb) from public, anon, authenticated;
grant execute on function public.consume_rate_limits(jsonb) to service_role;
