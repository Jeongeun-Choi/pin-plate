-- Safe before any deploy: the web app never reads these tables from the browser.
begin;
revoke all on table public."user", public.account, public.session, public.verification
  from public, anon, authenticated;
commit;
