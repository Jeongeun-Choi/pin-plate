-- Read only. Returns counts and privileges, never emails or names.
with app as (
  select u.id, lower(u.email) as email, u."emailVerified" as is_verified,
         u.id ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' as is_uuid,
         exists (select 1 from public.account a
                 where a."userId" = u.id and a."providerId" = 'google') as has_google
  from public."user" u
),
sup as (
  select id::text as id, lower(email) as email,
         email_confirmed_at is not null as is_verified
  from auth.users
)
select '1. 저장이 막힌 구글 계정' as item, count(*)::text as value
from app where has_google and not is_uuid
union all
select '2. 막힌 미인증 계정(시험 계정 추정)', count(*)::text
from app where not is_uuid and not is_verified
union all
select '3. 인증 서버에 없는 이메일 가입자', count(*)::text
from sup where is_verified and not exists (select 1 from app where app.id = sup.id)
union all
select '4. 이메일은 같고 id가 다른 계정', count(*)::text
from sup join app using (email) where sup.is_verified and app.id <> sup.id
union all
select '5. 그중 미인증이라 멈춰야 하는 계정', count(*)::text
from sup join app using (email)
where sup.is_verified and app.id <> sup.id and not app.is_verified
union all
select '6. 중복 이메일', (
  (select count(*) from (select email from app group by email having count(*) > 1) d)
  + (select count(*) from (select email from sup where is_verified
                           group by email having count(*) > 1) d))::text
union all
select '7. id는 같고 이메일이 다른 계정', count(*)::text
from sup join app using (id) where app.email is distinct from sup.email
union all
select '8. 프로필 없는 이메일 가입자', count(*)::text
from sup where not exists (select 1 from public.profiles p where p.id::text = sup.id)
union all
select '9. auth.users 권한(트리거/삭제/수정)', concat_ws(' / ',
  has_table_privilege('postgres', 'auth.users', 'TRIGGER'),
  has_table_privilege('postgres', 'auth.users', 'DELETE'),
  has_table_privilege('postgres', 'auth.users', 'UPDATE'))
union all
select '10. auth.users 트리거', coalesce(string_agg(tgname::text, ', '), '없음')
from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal
order by 1;
