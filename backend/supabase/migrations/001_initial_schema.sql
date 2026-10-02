-- Vision Build AZ CMS: initial Supabase schema.
--
-- This project intentionally accepts no browser-side Supabase access.  The
-- NestJS API deployed to Render uses SUPABASE_SECRET_KEY server-side;
-- all application tables and the asset bucket are consequently private.

begin;

-- ---------------------------------------------------------------------------
-- Auth profiles and roles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'student'
    check (role in ('admin', 'editor', 'student'))
);

comment on table public.profiles is
  'Application roles for Supabase Auth users. New users are always students.';
comment on column public.profiles.role is
  'Only admin, editor, and student are valid roles. Role changes are performed by the trusted Render backend or Supabase SQL editor.';

-- Do not read role data from raw_user_meta_data: a user can change that data.
-- This SECURITY DEFINER trigger assigns the safe student role on every signup.
create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, nullif(lower(new.email), ''))
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create function public.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.profiles
     set email = nullif(lower(new.email), '')
   where id = new.id;

  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_auth_user_email();

-- Backfill profiles if this migration is applied after users already exist.
insert into public.profiles (id, email)
select id, nullif(lower(email), '')
from auth.users
on conflict (id) do update
  set email = excluded.email;

-- First-admin bootstrap (run in the Supabase SQL editor *after* creating the
-- owner through Supabase Auth):
--
--   update public.profiles
--      set role = 'admin'
--    where email = 'owner@example.com';
--
-- Confirm exactly one row was updated before sharing access. Never put the
-- service-role key in the browser or a public repository.

-- ---------------------------------------------------------------------------
-- CMS documents, immutable revisions, and asset metadata
-- ---------------------------------------------------------------------------

create table public.site_documents (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(trim(slug)) > 0),
  draft_title text not null check (length(trim(draft_title)) > 0),
  published_title text,
  draft jsonb not null default '{}'::jsonb,
  published jsonb,
  draft_version integer not null default 1 check (draft_version >= 1),
  published_version integer check (published_version >= 1),
  draft_updated_by uuid references public.profiles (id) on delete set null,
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_documents_published_state_check check (
    (published is null and published_title is null and published_version is null and published_by is null and published_at is null)
    or
    (published is not null and published_title is not null and published_version is not null and published_by is not null and published_at is not null)
  )
);

comment on table public.site_documents is
  'One CMS document per editable page or site setting. The Render API changes content and increments the applicable version.';
comment on column public.site_documents.draft is
  'Unpublished editor JSON. This is never exposed directly to anonymous clients.';
comment on column public.site_documents.draft_title is
  'Unpublished draft title. It is only exposed to administrators.';
comment on column public.site_documents.published is
  'The last published JSON snapshot. Null means the document has never been published.';
comment on column public.site_documents.published_title is
  'The title released with the published JSON snapshot. Anonymous visitors never receive a draft title.';

create table public.site_revisions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.site_documents (id) on delete cascade,
  version integer not null check (version >= 1),
  state text not null check (state in ('draft', 'published')),
  snapshot jsonb not null,
  created_by uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  unique (document_id, state, version)
);

comment on table public.site_revisions is
  'Append-only snapshots written by the trusted Render API whenever a draft or published document version changes. Each snapshot contains both content and the matching title.';

create table public.site_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'site-assets' check (bucket = 'site-assets'),
  path text not null check (length(trim(path)) > 0),
  public_url text,
  alt_text text,
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);

comment on table public.site_assets is
  'Metadata for files in the private site-assets Storage bucket. public_url is optional and may contain an application/CDN URL; use signed URLs for direct private-bucket access.';

create index site_documents_published_at_idx
  on public.site_documents (published_at desc)
  where published is not null;
create index site_revisions_document_created_at_idx
  on public.site_revisions (document_id, created_at desc);
create index site_assets_created_at_idx
  on public.site_assets (created_at desc);

-- Keep the document timestamp honest regardless of which trusted server updates it.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_site_documents_updated_at
  before update on public.site_documents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Contact and booking intake
-- ---------------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text not null check (length(trim(email)) > 0),
  phone text,
  message text,
  subject text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text not null check (length(trim(email)) > 0),
  phone text,
  service_slug text,
  scheduled_for timestamptz,
  message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index leads_created_at_idx on public.leads (created_at desc);
create index leads_email_idx on public.leads (lower(email));
create index booking_requests_created_at_idx on public.booking_requests (created_at desc);
create index booking_requests_scheduled_for_idx on public.booking_requests (scheduled_for)
  where scheduled_for is not null;

comment on table public.leads is
  'Private contact-form submissions. The browser submits to Render, not directly to Supabase.';
comment on table public.booking_requests is
  'Private booking-form submissions. The browser submits to Render, not directly to Supabase.';

-- ---------------------------------------------------------------------------
-- Private Storage bucket
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('site-assets', 'site-assets', false)
on conflict (id) do update
  set public = false;

-- ---------------------------------------------------------------------------
-- Row-level security: only the server-side service role may use these tables.
-- There are deliberately no anon/authenticated policies. The Render backend
-- must retain SUPABASE_SECRET_KEY on the server and never send it to a
-- browser. service_role bypasses RLS, but explicit policies document and
-- preserve the intended access model for future role changes.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.site_documents enable row level security;
alter table public.site_revisions enable row level security;
alter table public.site_assets enable row level security;
alter table public.leads enable row level security;
alter table public.booking_requests enable row level security;

create policy "Render service role manages profiles"
  on public.profiles for all to service_role
  using (true) with check (true);
create policy "Render service role manages site documents"
  on public.site_documents for all to service_role
  using (true) with check (true);
create policy "Render service role manages site revisions"
  on public.site_revisions for all to service_role
  using (true) with check (true);
create policy "Render service role manages site assets"
  on public.site_assets for all to service_role
  using (true) with check (true);
create policy "Render service role manages leads"
  on public.leads for all to service_role
  using (true) with check (true);
create policy "Render service role manages booking requests"
  on public.booking_requests for all to service_role
  using (true) with check (true);

-- Storage tables already have RLS enabled by Supabase. Restrict this bucket
-- to the same server role; no public, anon, or authenticated client policy is
-- created.
create policy "Render service role manages site-assets objects"
  on storage.objects for all to service_role
  using (bucket_id = 'site-assets')
  with check (bucket_id = 'site-assets');

-- Remove default API grants from browser roles as an additional guardrail.
revoke all on table public.profiles, public.site_documents, public.site_revisions,
  public.site_assets, public.leads, public.booking_requests from anon, authenticated;
grant all on table public.profiles, public.site_documents, public.site_revisions,
  public.site_assets, public.leads, public.booking_requests to service_role;

-- These trigger functions are internal implementation details, not RPCs.
revoke all on function public.handle_new_auth_user() from public;
revoke all on function public.sync_auth_user_email() from public;
revoke all on function public.set_updated_at() from public;
grant execute on function public.handle_new_auth_user() to supabase_auth_admin;
grant execute on function public.sync_auth_user_email() to supabase_auth_admin;
grant execute on function public.set_updated_at() to service_role;

commit;
