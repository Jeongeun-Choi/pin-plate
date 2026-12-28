-- Safe before any deploy: posts are read through the server and own-profile policies remain.
begin;
drop policy if exists "Public posts are viewable by everyone" on public.posts;
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
commit;
