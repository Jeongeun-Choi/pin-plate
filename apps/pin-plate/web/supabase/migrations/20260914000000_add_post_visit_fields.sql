alter table public.posts
  add column if not exists visited_on date;

update public.posts
set visited_on = (created_at at time zone 'Asia/Seoul')::date
where visited_on is null;

alter table public.posts
  alter column visited_on set default (timezone('Asia/Seoul', now()))::date,
  alter column visited_on set not null,
  alter column rating drop not null;

update public.posts as post
set place_id = place.id
from public.places as place
where post.place_id is null
  and place.user_id = post.user_id
  and place.kakao_place_id = post.kakao_place_id;

create index if not exists posts_place_visit_timeline_idx
  on public.posts (place_id, visited_on desc, id desc);
