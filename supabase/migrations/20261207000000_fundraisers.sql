-- Fundraisers: one campaign live at a time, shown on meetmypets.app (landing section + /fundraiser/).
-- apps/admin (service_role) is the only writer; apps/marketing reads the live row with the publishable key (anon).
-- Visibility is status + dates only: live, not deleted, and now between starts_at and ends_at.
-- Amounts are whole rupees, typed in by an admin; there is no payment integration.
-- Supabase default privileges hand new tables to anon/authenticated, so everything is revoked and granted back below.

create table if not exists public.fundraisers (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  -- Short label above the title, e.g. "Medical aid" or "Food drive".
  cause text check (cause is null or char_length(btrim(cause)) between 1 and 60),
  -- Landing-section text and meta description.
  summary text not null check (char_length(btrim(summary)) between 1 and 320),
  -- Same sanitised TipTap JSON as blog_posts.content; never HTML.
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb check (jsonb_typeof(content) = 'object'),
  featured_image text,
  featured_image_alt text,
  goal_amount bigint not null check (goal_amount > 0),
  raised_amount bigint not null default 0 check (raised_amount >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  donate_url text check (donate_url is null or donate_url like 'https://%'),
  view_button_label text not null default 'View fundraiser' check (char_length(btrim(view_button_label)) between 1 and 40),
  donate_button_label text not null default 'Donate now' check (char_length(btrim(donate_button_label)) between 1 and 40),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'live', 'ended')),
  -- Set the first time it goes live; kept if it is ended and relaunched.
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  deleted_by uuid,
  constraint fundraisers_dates_order check (starts_at is null or ends_at is null or ends_at > starts_at),
  constraint fundraisers_live_has_link check (status <> 'live' or donate_url is not null),
  constraint fundraisers_live_has_dates check (status <> 'live' or (starts_at is not null and ends_at is not null)),
  constraint fundraisers_live_has_published check (status <> 'live' or published_at is not null)
);

comment on table public.fundraisers is
  'Fundraising campaigns. Written by apps/admin (service_role). anon sees only the live, non-deleted row inside its start/end dates, and only public columns.';

-- At most one live campaign: a second "go live" fails instead of showing two.
create unique index if not exists fundraisers_one_live_key
  on public.fundraisers ((true)) where status = 'live' and deleted_at is null;
create index if not exists fundraisers_updated_idx on public.fundraisers (updated_at desc);

revoke all on public.fundraisers from anon, authenticated, service_role;

-- No DELETE: deletion is soft.
grant select, insert, update on public.fundraisers to service_role;

grant select (
  id, title, cause, summary, content, featured_image, featured_image_alt,
  goal_amount, raised_amount, currency, donate_url, view_button_label, donate_button_label,
  starts_at, ends_at, published_at, updated_at
) on public.fundraisers to anon;

alter table public.fundraisers enable row level security;

drop policy if exists "Public can read the live fundraiser" on public.fundraisers;
create policy "Public can read the live fundraiser" on public.fundraisers
  for select to anon
  using (status = 'live' and deleted_at is null and starts_at <= now() and ends_at > now());
