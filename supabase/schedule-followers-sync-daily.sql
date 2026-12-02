-- LUX WEAR: five-minute Instagram followers snapshot.
-- Prerequisites:
-- 1) The Edge Function luxwear-followers-sync is deployed.
-- 2) Verify JWT is OFF for that function; it authenticates x-sync-secret.
-- 3) Store the SAME value used by the Edge Function secret FOLLOWERS_SYNC_SECRET
--    in Supabase Vault under the name FOLLOWERS_SYNC_SECRET.
--    Never paste the secret into this file or commit it to GitHub.
-- Schedule: every 5 minutes (UTC; timezone-independent interval).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (
    select 1
    from vault.decrypted_secrets
    where name = 'FOLLOWERS_SYNC_SECRET'
      and decrypted_secret is not null
      and length(decrypted_secret) > 0
  ) then
    raise exception 'Missing Supabase Vault secret FOLLOWERS_SYNC_SECRET. Add it to Vault, then rerun this script.';
  end if;
end
$$;

do $$
declare
  existing_job record;
begin
  for existing_job in
    select jobid from cron.job where jobname in ('luxwear-followers-daily', 'luxwear-followers-every-5-minutes')
  loop
    perform cron.unschedule(existing_job.jobid);
  end loop;
end
$$;

select cron.schedule(
  'luxwear-followers-every-5-minutes',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := 'https://hxyxwvpipnlxjyyoptyb.supabase.co/functions/v1/luxwear-followers-sync',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-sync-secret', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'FOLLOWERS_SYNC_SECRET'
          limit 1
        )
      ),
      body := '{}'::jsonb
    ) as request_id;
  $job$
);
