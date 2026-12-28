-- 새 웹 버전(POST /api/shared-maps)이 운영에 배포된 것을 확인한 뒤에만 실행한다.
-- 먼저 실행하면 이전 버전의 공유 링크 생성이 실패한다.
-- 의도적으로 migrations 밖에 두어 `supabase db push`로 미리 적용되지 않게 한다.

revoke execute on function public.create_shared_map_with_places(
  uuid, text, text, text, text, text, integer, text, jsonb
) from public, anon, authenticated;

drop policy if exists "users can create their own shared maps"
  on public.shared_maps;

drop policy if exists "users can create places for their own shared maps"
  on public.shared_map_places;
