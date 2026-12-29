-- Stops mirroring confirmed email users into Better Auth. Existing accounts keep working.
-- Run repair_app_users.sql after recreating the triggers from the migration.
begin;
drop trigger if exists on_auth_user_inserted_confirmed on auth.users;
drop trigger if exists on_auth_user_confirmed on auth.users;
commit;
