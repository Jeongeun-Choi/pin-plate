-- Safe before the web deploy: the current web always sends a place and ignores the new columns.
begin;

set local lock_timeout = '5s';

alter table public.posts
  add column visibility text not null default 'private'
    constraint posts_visibility_check check (visibility in ('private', 'public')),
  add column is_place_public boolean not null default false,
  alter column place_name drop not null,
  add constraint posts_place_public_check
    check (
      not is_place_public
      or (visibility = 'public' and place_name is not null and place_id is not null)
    );

-- Removing an empty place must not take a post that was saved at the same moment with it.
alter table public.posts
  drop constraint posts_place_id_fkey,
  add constraint posts_place_id_fkey foreign key (place_id)
    references public.places (id) on delete no action;

-- Only the server may write posts, so its sharing rules cannot be bypassed from the browser.
revoke insert, update on table public.posts from public, anon, authenticated;

commit;
