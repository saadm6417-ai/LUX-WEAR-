create table if not exists public.store_prayer_times (
  prayer_date date primary key,
  timings jsonb not null,
  source text not null default 'AlAdhan · Egyptian General Authority of Survey (method 5)',
  fetched_at timestamptz not null default now()
);
alter table public.store_prayer_times enable row level security;
revoke all on table public.store_prayer_times from anon, authenticated;
grant all on table public.store_prayer_times to service_role;
