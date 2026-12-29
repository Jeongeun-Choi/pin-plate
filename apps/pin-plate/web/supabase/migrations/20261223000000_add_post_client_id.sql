alter table public.posts
  add column if not exists client_id uuid;

create unique index if not exists posts_user_id_client_id_unique_idx
  on public.posts (user_id, client_id)
  where client_id is not null;
