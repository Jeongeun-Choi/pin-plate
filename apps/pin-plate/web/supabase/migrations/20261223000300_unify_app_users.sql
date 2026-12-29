-- Deploy the auth Worker that issues uuid ids before running this.
begin;

set local lock_timeout = '5s';

lock table auth.users, public."user", public.account, public.session,
  public.profiles, public.posts, public.places, public.shared_maps
  in share row exclusive mode;

create table public.private_user_id_changes (
  old_id text primary key,
  new_id uuid not null unique,
  changed_at timestamptz not null default now()
);

alter table public.private_user_id_changes enable row level security;
revoke all on table public.private_user_id_changes from public, anon, authenticated;
grant select on table public.private_user_id_changes to service_role;

do $$
declare
  v_duplicate_emails integer;
  v_unverified_conflicts integer;
  v_id_collisions integer;
begin
  select count(*) into v_duplicate_emails
  from (
    select lower(email) from public."user" group by lower(email) having count(*) > 1
    union all
    select lower(email) from auth.users
    where email_confirmed_at is not null and email is not null
    group by lower(email) having count(*) > 1
  ) as duplicates;

  select count(*) into v_unverified_conflicts
  from public."user" as app_user
  join auth.users as auth_user on lower(auth_user.email) = lower(app_user.email)
  where auth_user.email_confirmed_at is not null
    and auth_user.id::text <> app_user.id
    and not app_user."emailVerified";

  select count(*) into v_id_collisions
  from public."user" as app_user
  join auth.users as auth_user on lower(auth_user.email) = lower(app_user.email)
  where auth_user.email_confirmed_at is not null
    and auth_user.id::text <> app_user.id
    and (
      exists (select 1 from public."user" as taken where taken.id = auth_user.id::text)
      or exists (select 1 from auth.users as owner where owner.id::text = app_user.id)
    );

  if v_duplicate_emails + v_unverified_conflicts + v_id_collisions > 0 then
    raise exception
      'unify_app_users_conflict: duplicate_emails=%, unverified_conflicts=%, id_collisions=%',
      v_duplicate_emails, v_unverified_conflicts, v_id_collisions;
  end if;
end;
$$;

alter table public.account
  drop constraint "account_userId_fkey",
  add constraint "account_userId_fkey" foreign key ("userId")
    references public."user" (id) on update cascade on delete cascade;

alter table public.session
  drop constraint "session_userId_fkey",
  add constraint "session_userId_fkey" foreign key ("userId")
    references public."user" (id) on update cascade on delete cascade;

-- A verified email identifies one person, so the Supabase id that owns the data wins.
insert into public.private_user_id_changes (old_id, new_id)
select app_user.id, coalesce(auth_user.id, gen_random_uuid())
from public."user" as app_user
left join auth.users as auth_user
  on lower(auth_user.email) = lower(app_user.email)
  and auth_user.email_confirmed_at is not null
where app_user."emailVerified"
  and (
    auth_user.id::text <> app_user.id
    or (
      auth_user.id is null
      and app_user.id !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    )
  );

update public."user" as app_user
set id = change.new_id::text
from public.private_user_id_changes as change
where app_user.id = change.old_id;

insert into public."user" (id, name, email, "emailVerified", image, "createdAt", "updatedAt")
select
  auth_user.id::text,
  coalesce(
    nullif(btrim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
    split_part(auth_user.email, '@', 1)
  ),
  lower(auth_user.email),
  true,
  auth_user.raw_user_meta_data ->> 'avatar_url',
  coalesce(auth_user.created_at, now()),
  now()
from auth.users as auth_user
where auth_user.email_confirmed_at is not null
  and auth_user.email is not null
  and not exists (
    select 1 from public."user" as app_user where app_user.id = auth_user.id::text
  );

create unique index user_lower_email_unique_idx on public."user" (lower(email));

alter table public.profiles drop constraint profiles_id_fkey;

insert into public.profiles (id)
select id from auth.users
union
select id::uuid from public."user"
where id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
on conflict (id) do nothing;

alter table public.posts
  drop constraint posts_user_id_fkey,
  add constraint posts_user_id_fkey foreign key (user_id)
    references public.profiles (id) on delete cascade;

alter table public.places
  drop constraint places_user_id_fkey,
  add constraint places_user_id_fkey foreign key (user_id)
    references public.profiles (id) on delete cascade;

alter table public.shared_maps
  drop constraint shared_maps_owner_id_fkey,
  add constraint shared_maps_owner_id_fkey foreign key (owner_id)
    references public.profiles (id) on delete cascade;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create function public.create_profile_for_app_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id::uuid) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_app_user_created
  after insert on public."user"
  for each row execute function public.create_profile_for_app_user();

create function public.sync_confirmed_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public."user" (id, name, email, "emailVerified", image, "updatedAt")
  values (
    new.id::text,
    coalesce(
      nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      pg_catalog.split_part(new.email, '@', 1)
    ),
    pg_catalog.lower(new.email),
    true,
    new.raw_user_meta_data ->> 'avatar_url',
    pg_catalog.now()
  )
  on conflict do nothing;

  if not exists (select 1 from public."user" as app_user where app_user.id = new.id::text) then
    raise warning 'sync_confirmed_auth_user skipped: email belongs to another account (%)', new.id;
  end if;

  return new;
exception
  -- Email confirmation must succeed even when Google linking cannot be prepared.
  when others then
    raise warning 'sync_confirmed_auth_user failed for %: %', new.id, sqlerrm;
    return new;
end;
$$;

create trigger on_auth_user_inserted_confirmed
  after insert on auth.users
  for each row
  when (new.email_confirmed_at is not null and new.email is not null)
  execute function public.sync_confirmed_auth_user();

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (
    old.email_confirmed_at is null
    and new.email_confirmed_at is not null
    and new.email is not null
  )
  execute function public.sync_confirmed_auth_user();

create function public.delete_app_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null then
    raise exception 'delete_app_user_requires_id' using errcode = '22023';
  end if;

  delete from public.profiles where id = p_user_id;
  delete from public."user" where id = p_user_id::text;
  delete from auth.users where id = p_user_id;
end;
$$;

-- These tables hold session and Google tokens. Only the auth Worker's own role needs full access.
revoke all on table public."user", public.account, public.session, public.verification
  from public, anon, authenticated;
grant select on table public."user", public.account to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.create_profile_for_app_user() from public, anon, authenticated;
revoke all on function public.sync_confirmed_auth_user() from public, anon, authenticated;
revoke all on function public.delete_app_user(uuid) from public, anon, authenticated;
grant execute on function public.delete_app_user(uuid) to service_role;

commit;
