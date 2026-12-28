-- Safe to run repeatedly. Fills in accounts and profiles that a trigger missed.
begin;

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
on conflict do nothing;

insert into public.profiles (id)
select id from auth.users
union
select id::uuid from public."user"
where id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
on conflict (id) do nothing;

commit;
