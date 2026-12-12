-- LUX WEAR website analytics
-- Run once in Supabase Dashboard > SQL Editor.
-- Anonymous visitors can INSERT page views only. Only authenticated LUX WEAR admins can SELECT.
create table if not exists public.website_page_views (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  session_id uuid not null,
  page_path text not null check (char_length(page_path) between 1 and 512 and left(page_path, 1) = '/'),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 255),
  created_at timestamptz not null default now()
);

create index if not exists website_page_views_created_at_idx
  on public.website_page_views (created_at desc);
create index if not exists website_page_views_visitor_created_idx
  on public.website_page_views (visitor_id, created_at desc);
create index if not exists website_page_views_session_created_idx
  on public.website_page_views (session_id, created_at desc);

alter table public.website_page_views enable row level security;

drop policy if exists "Public can record website page views" on public.website_page_views;
create policy "Public can record website page views"
  on public.website_page_views
  for insert
  to anon, authenticated
  with check (
    visitor_id is not null
    and session_id is not null
    and char_length(page_path) between 1 and 512
    and left(page_path, 1) = '/'
    and position('?' in page_path) = 0
    and position('#' in page_path) = 0
    and (referrer_host is null or char_length(referrer_host) <= 255)
    and created_at >= now() - interval '5 minutes'
    and created_at <= now() + interval '1 minute'
  );

drop policy if exists "LUX WEAR admins can read website page views" on public.website_page_views;
create policy "LUX WEAR admins can read website page views"
  on public.website_page_views
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users as admins
      where admins.user_id = (select auth.uid())
    )
  );

revoke all on public.website_page_views from anon, authenticated;
grant insert (visitor_id, session_id, page_path, referrer_host)
  on public.website_page_views to anon, authenticated;
grant select on public.website_page_views to authenticated;


-- Interaction events used by the "Website Performance" report.
create table if not exists public.website_events (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  session_id uuid not null,
  page_path text not null check (char_length(page_path) between 1 and 512 and left(page_path, 1) = '/'),
  event_type text not null default 'click' check (event_type = 'click'),
  element_type text not null check (element_type in ('a','button','submit')),
  element_label text not null check (char_length(element_label) between 1 and 120),
  element_id text check (element_id is null or char_length(element_id) <= 120),
  destination_host text check (destination_host is null or char_length(destination_host) <= 255),
  created_at timestamptz not null default now()
);

create index if not exists website_events_created_at_idx
  on public.website_events (created_at desc);
create index if not exists website_events_page_created_idx
  on public.website_events (page_path, created_at desc);
create index if not exists website_events_session_created_idx
  on public.website_events (session_id, created_at desc);

alter table public.website_events enable row level security;

drop policy if exists "Public can record website interaction events" on public.website_events;
create policy "Public can record website interaction events"
  on public.website_events for insert to anon, authenticated
  with check (
    visitor_id is not null and session_id is not null
    and char_length(page_path) between 1 and 512
    and left(page_path, 1) = '/'
    and position('?' in page_path) = 0
    and position('#' in page_path) = 0
    and event_type = 'click'
    and element_type in ('a','button','submit')
    and char_length(element_label) between 1 and 120
    and (element_id is null or char_length(element_id) <= 120)
    and (destination_host is null or char_length(destination_host) <= 255)
    and created_at >= now() - interval '5 minutes'
    and created_at <= now() + interval '1 minute'
  );

drop policy if exists "LUX WEAR admins can read website interaction events" on public.website_events;
create policy "LUX WEAR admins can read website interaction events"
  on public.website_events for select to authenticated
  using (
    exists (select 1 from public.admin_users admins where admins.user_id = (select auth.uid()))
  );

revoke all on public.website_events from anon, authenticated;
grant insert (visitor_id, session_id, page_path, event_type, element_type, element_label, element_id, destination_host)
  on public.website_events to anon, authenticated;
grant select on public.website_events to authenticated;
