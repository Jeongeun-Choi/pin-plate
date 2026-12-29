-- Read only. Every count except the last should be 0 after the migration.
select '1. 프로필 없는 인증 계정' as item, count(*) as value
from public."user" u
where u."emailVerified" and not exists (select 1 from public.profiles p where p.id::text = u.id)
union all
select '2. 프로필 없는 이메일 가입자', count(*)
from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)
union all
select '3. 주인 없는 프로필', count(*)
from public.profiles p
where not exists (select 1 from auth.users u where u.id = p.id)
  and not exists (select 1 from public."user" u where u.id = p.id::text)
union all
select '4. 구글과 연결할 수 없는 이메일 가입자', count(*)
from auth.users a
where a.email_confirmed_at is not null
  and not exists (select 1 from public."user" u where u.id = a.id::text)
union all
select '5. 이번에 id를 바꾼 계정', count(*) from public.private_user_id_changes
order by 1;
