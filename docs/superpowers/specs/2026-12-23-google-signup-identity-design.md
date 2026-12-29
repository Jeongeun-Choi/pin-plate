# 구글 가입자 계정 연결 설계

- 날짜: 2026-12-23
- 상태: 구현 완료, 운영 적용 전
- 관계: `2026-12-23-food-community-design.md` 5절 "선행 조건: 사용자 id"를 구체화한다.

## 1. 문제

구글 로그인은 Better Auth(`public."user"`, id는 text)를, 이메일 가입은 Supabase Auth(`auth.users`, id는 uuid)를 쓴다. `posts`, `places`, `shared_maps`, `profiles`의 사용자 열은 uuid이고 `auth.users`를 참조한다.

- Better Auth의 기본 id는 uuid가 아니라서 새 구글 가입자의 저장·조회가 모두 실패한다.
- uuid여도 `auth.users`에 없으면 외래키가 거절한다.
- 새 구글 가입자는 프로필이 없어 마이페이지가 계속 로딩 상태로 남는다.
- `handle_new_user`는 없는 열(`email`, `name`, `image_url`)에 넣으려다 항상 실패하고 경고만 남긴다. 이메일 가입은 앱이 따로 프로필을 만들어 드러나지 않았다.
- 탈퇴와 닉네임 변경은 Supabase 세션만 사용해 구글 사용자에게 동작하지 않는다.
- 8월 이전 작업 뒤 이메일로 가입한 사람이 같은 이메일로 구글 로그인하면 별도 계정이 된다.

영향 범위: 8월 백업의 비 uuid 계정 6개는 모두 `smoke:auth`가 만든 시험 계정이다. 이후의 실제 피해 계정 수는 운영 DB에서 확인해야 한다.

## 2. 결정

`public.profiles`를 두 인증 방식이 공유하는 앱 사용자 표로 쓴다. 데이터 테이블은 `profiles(id)`를 참조하고, 두 인증 테이블은 가입 시 프로필을 만든다.

검토한 대안: 외래키를 `public."user"`로 옮기면 타입이 다르고 이메일 가입자가 빠진다. 구글 가입자를 `auth.users`에도 만들면 두 인증 상태를 계속 맞춰야 한다. 외래키를 없애면 잘못된 소유자를 막지 못한다.

## 3. Worker (`apps/pin-plate/api/src/auth.ts`)

- `advanced.database.generateId: () => crypto.randomUUID()`. 문자열 `'uuid'`는 Postgres에서 DB 기본값에 맡기는데 현재 id 열에는 기본값이 없어 insert가 실패하므로 쓰지 않는다.
- `emailAndPassword.disableSignUp: true`. 웹은 이 가입 경로를 쓰지 않는다. 열려 있으면 남의 이메일로 미인증 계정을 먼저 만들어 그 사람의 구글 로그인을 막을 수 있다.
- `smoke:auth`는 기본으로 가입이 차단되는지만 확인하고 계정을 만들지 않도록 바꾼다. README도 고친다.
- 계정 연결 설정은 기본값을 유지한다. 양쪽 이메일이 모두 인증된 경우에만 연결된다.

## 4. DB 마이그레이션 `20261223000300_unify_app_users.sql`

하나의 트랜잭션에서 순서대로 실행한다. 시작할 때 `lock_timeout = '5s'`를 두어 오래 막히지 않게 한다.

1. `auth.users`(가입이 끼어들지 못하게 `share row exclusive`), `public."user"`, `account`, `session`, `profiles`, `posts`, `places`, `shared_maps`를 잠근다.
2. `account."userId"`, `session."userId"` 외래키에 `on update cascade`를 추가한다.
3. 사전 검사를 하고, 하나라도 걸리면 원인별 개수를 담은 오류로 전체를 취소한다.
   - `lower(email)`이 같은 `public."user"` 또는 인증된 `auth.users`가 둘 이상
   - 미인증 `public."user"`와 인증된 `auth.users`의 이메일이 같음
   - 바꿀 id가 이미 다른 이메일의 `public."user"`에서 쓰임
   - 같은 이메일의 두 계정이 서로 다른 id로 각각 글·장소·공유 지도·프로필을 가짐. 자동으로 합치지 않고 사람이 판단한다.
4. 계정 id를 맞춘다.
   - 인증된 `auth.users`와 이메일이 같고 id가 다른 인증된 `public."user"`는 `auth.users`의 id로 바꾼다. Worker 배포 뒤 만들어진 uuid 계정도 포함한다.
   - 남은 비 uuid 인증 계정은 새 uuid로 바꾼다.
   - 이전·이후 id를 RLS가 켜진 `private_user_id_changes(old_id, new_id, changed_at)`에 남긴다. 세션과 연결 계정은 2의 연쇄 수정으로 따라간다.
   - 인증된 `auth.users` 중 `public."user"`에 없는 사용자를 같은 id로 추가한다.
   - 미인증 비 uuid 계정(시험 계정)은 건드리지 않는다.
   - `lower(email)` 유니크 인덱스를 추가한다.
5. 모든 `auth.users`와 uuid 형식 `public."user"`의 프로필을 `on conflict do nothing`으로 채운다.
6. `profiles_id_fkey`를 제거하고 `posts`, `places`, `shared_maps`의 사용자 외래키를 `profiles(id) on delete cascade`로 바꾼다. 어긋난 행이 있으면 전체가 취소된다.
7. 트리거를 정리한다.
   - `handle_new_user`: `profiles(id)`만 넣는다. 닉네임은 기존처럼 가입 코드가 넣는다.
   - `sync_confirmed_auth_user`: `auth.users`의 `after insert or update of email_confirmed_at`에서 `email_confirmed_at`이 null에서 값으로 바뀌면(또는 insert부터 값이 있으면) `public."user"`에 같은 id로 추가한다. 나중에 같은 이메일로 구글 로그인하면 Better Auth가 기존 계정에 연결한다. 실패해도 로그인은 막지 않고 경고를 남긴다.
   - `create_profile_for_app_user`: `public."user"` insert 뒤 프로필을 만든다. 실패하면 가입도 실패시켜 반쪽 계정을 남기지 않는다. uuid가 아닌 id는 거절한다.
8. `delete_app_user(p_user_id uuid)`: 프로필(글·장소·공유 지도 연쇄 삭제), `public."user"`(계정·세션 연쇄 삭제), `auth.users`를 한 트랜잭션에서 지운다.

모든 함수는 `security definer`, `search_path = ''`이고 본문의 테이블·함수에 스키마를 붙인다. `PUBLIC`, `anon`, `authenticated`의 실행 권한을 회수하고 `delete_app_user`만 `service_role`에 준다.

인증 테이블 4개(`user`, `account`, `session`, `verification`)의 `anon`·`authenticated` 권한을 회수한다. 백업에서 RLS가 꺼져 있고 세션·구글 토큰이 들어 있다. 배포와 무관하게 `supabase/hotfix/`의 SQL로 먼저 막는다.

Supabase 대시보드에서 `auth.users`만 지우면 프로필과 글이 남는다. 계정 삭제는 `delete_app_user`를 쓴다.

## 5. 웹

- `DELETE /api/account`: `requireUser`로 얻은 id만 `delete_app_user`에 넘긴다. `deleteAccount` 서버 액션을 대체한다. 성공 뒤 `WithdrawalModal`이 기존 `logout()`과 캐시 정리를 실행한다. 로그아웃 요청 실패는 탈퇴 실패로 보이지 않는다.
- `PATCH /api/profile`: 본인의 닉네임만 바꾼다. 앞뒤 공백을 제거하고 2~20자를 검증한다. 편집 화면의 브라우저 직접 수정을 대체한다.
- `signup`:
  - Supabase가 이미 있는 이메일에 가짜 사용자(`identities: []`)를 돌려주는 경우 프로필을 만들지 않고 기존 "이미 가입된 이메일" 오류를 보인다. 지금은 외래키가 막아 주지만 외래키를 옮기면 주인 없는 프로필이 생길 수 있다.
  - 가입 전에 `public."user"`에 같은 이메일이 있으면 가입을 막고 "이미 가입된 이메일이에요. Google로 로그인해 주세요"를 보인다.
- 마이페이지: 조회가 끝났는데 프로필이 없으면 무한 로딩 대신 오류와 다시 시도 버튼을 보인다.

남는 경우: 이메일 가입 후 인증하기 전에 같은 이메일로 구글 가입을 먼저 끝내면 계정이 둘로 나뉜다. 두 계정 모두 이메일 주인만 쓸 수 있어 권한 문제는 없다. 트리거가 경고를 남기고 확인 쿼리로 찾는다. 가입 확인과 저장 사이의 동시 요청도 같다.

구글 이름은 닉네임에 자동으로 넣지 않는다. 닉네임이 없으면 지금처럼 "사용자"로 보이고, 커뮤니티 공개 전에 직접 정한다.

## 6. 적용 순서

1. 확인 쿼리로 피해 계정 수, 4절 3의 충돌 수, 현재 외래키·트리거 이름, `postgres`의 `auth.users` 트리거·삭제 권한을 본다. 충돌이 있으면 멈춘다.
2. Supabase 백업을 만든다.
3. Worker를 배포한다. 이후 새 계정은 uuid를 받지만 아직 저장은 안 된다(지금과 같음).
4. 마이그레이션을 적용한다. 이때부터 구글 가입자의 저장이 동작한다.
5. 웹을 배포한다. 이전 웹의 로그인·글 저장·이메일 사용자의 탈퇴는 바뀐 DB에서도 동작한다. 구글 사용자의 탈퇴와 닉네임 변경은 지금도 실패하며, 이 배포부터 동작한다. 단, 4와 5 사이에 이미 있는 이메일로 가입을 시도하면 주인 없는 프로필이 생길 수 있어 바로 이어서 배포하고, 확인 쿼리로 찾아 지운다.
6. 새 구글 계정으로 가입 → 글 저장 → 닉네임 변경 → 탈퇴를 확인한다.

Worker보다 마이그레이션이 먼저 적용되면 새 구글 가입이 실패한다. 순서를 지킨다.

## 7. 되돌리기

- Worker: 이전 버전으로 되돌리면 새 id가 다시 비 uuid가 되어 가입이 거절된다. 마이그레이션 적용 뒤에는 되돌리지 않고 고쳐서 다시 배포한다.
- 웹: 이전 버전으로 되돌려도 된다.
- DB: 커밋 전 오류는 전체 취소된다. 커밋 뒤에는 새 구글 가입자의 글이 `auth.users`를 참조할 수 없으므로 이전 외래키로 돌아가지 않는다. 문제가 있는 트리거를 끄는 SQL과 빠진 프로필·계정을 다시 채우는 SQL을 `supabase/rollback/`에 두고 PGlite에서 함께 실행해 본다. 바뀐 id는 `private_user_id_changes`로 추적한다.

## 8. 테스트

- SQL은 개발 의존성 PGlite에 최소 `auth` 스키마를 만들어 실제로 실행한다: 비 uuid 구글 계정 변환과 세션 유지, 같은 이메일 연결, 미인증 계정 보존, 두 경로의 가입 트리거, 탈퇴 연쇄 삭제, 다른 사용자 데이터 보존, 권한, 충돌 시 전체 취소, insert와 update 양쪽의 이메일 인증. 1단계 마이그레이션 3개도 같은 환경에서 검증한다.
- 단위: `DELETE /api/account`, `PATCH /api/profile`, `signup`의 가짜 사용자·중복 이메일, 마이페이지 오류 상태.
- PGlite는 실제 Supabase의 권한 구성을 재현하지 못하므로 운영 적용 전 확인 쿼리가 여전히 필요하다.
