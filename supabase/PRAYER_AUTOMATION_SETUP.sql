-- LUX WEAR prayer automation scheduler.
-- Replace the placeholder with the SAME secret configured as PRAYER_CRON_SECRET
-- in Supabase Edge Function Secrets, then run this file in SQL Editor.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'luxwear_prayer_cron_secret') then
    perform vault.create_secret(
      'REPLACE_WITH_THE_SAME_LONG_RANDOM_SECRET',
      'luxwear_prayer_cron_secret',
      'LUX WEAR prayer automation cron authorization'
    );
  end if;
end
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'luxwear-prayer-auto-close';
select cron.schedule(
  'luxwear-prayer-auto-close',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://hxyxwvpipnlxjyyoptyb.supabase.co/functions/v1/luxwear-prayer-auto-close',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='luxwear_prayer_cron_secret' limit 1)
      ),
      body := '{}'::jsonb
    );
  $job$
);
