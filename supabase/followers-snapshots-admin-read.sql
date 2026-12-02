-- LUX WEAR: allow authenticated allow-listed admins to read follower snapshots.
-- Run this once in Supabase SQL Editor after confirming followers_auto_snapshots exists.

begin;

create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.is_luxwear_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, auth
as $luxadmin$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  );
$luxadmin$;

revoke all on function private.is_luxwear_admin() from public, anon;
grant execute on function private.is_luxwear_admin() to authenticated;

alter table public.followers_auto_snapshots enable row level security;

drop policy if exists lux_followers_admin_read on public.followers_auto_snapshots;
create policy lux_followers_admin_read
on public.followers_auto_snapshots
for select
to authenticated
using ((select private.is_luxwear_admin()));

grant select on public.followers_auto_snapshots to authenticated;

commit;
