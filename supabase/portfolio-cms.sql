-- Portfolio CMS schema (apply only to a dedicated, authorized Supabase project).
-- Keep project auth signups closed. Add authorized users explicitly to portfolio_admins.
create table if not exists public.portfolio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.portfolio_public (
  slug text primary key check (slug ~ '^(project:[a-z0-9-]+|section:[a-z0-9-]+)$'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  published_at timestamptz not null default now()
);
create table if not exists public.portfolio_drafts (
  slug text primary key check (slug ~ '^(project:[a-z0-9-]+|section:[a-z0-9-]+)$'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
create table if not exists public.portfolio_revisions (
  id bigint generated always as identity primary key,
  slug text not null,
  content jsonb not null,
  event text not null check (event in ('save', 'publish', 'unpublish', 'restore')),
  editor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists portfolio_revisions_slug_created_idx
  on public.portfolio_revisions (slug, created_at desc);

alter table public.portfolio_admins enable row level security;
alter table public.portfolio_public enable row level security;
alter table public.portfolio_drafts enable row level security;
alter table public.portfolio_revisions enable row level security;

-- No public access to the list of administrators; admin checks use own ID only.
create policy "admins see own membership" on public.portfolio_admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Only published rows are stored in this public table.
create policy "published content is public" on public.portfolio_public
  for select to anon, authenticated using (true);

create policy "admins publish" on public.portfolio_public
  for insert to authenticated
  with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "admins update published" on public.portfolio_public
  for update to authenticated
  using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "admins unpublish" on public.portfolio_public
  for delete to authenticated
  using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));

create policy "admins read drafts" on public.portfolio_drafts
  for select to authenticated
  using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "admins insert drafts" on public.portfolio_drafts
  for insert to authenticated
  with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())) and updated_by = (select auth.uid()));
create policy "admins update drafts" on public.portfolio_drafts
  for update to authenticated
  using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())) and updated_by = (select auth.uid()));

create policy "admins view history" on public.portfolio_revisions
  for select to authenticated
  using (exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "admins log history" on public.portfolio_revisions
  for insert to authenticated
  with check (editor_id = (select auth.uid()) and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));

-- Defense in depth: Supabase may grant default table access to anon/authenticated.
-- Remove it before granting only the intended Data API operations.
revoke all privileges on public.portfolio_admins,
  public.portfolio_drafts, public.portfolio_revisions, public.portfolio_public
from public, anon, authenticated;
revoke all on sequence public.portfolio_revisions_id_seq from public, anon;

grant usage on schema public to anon, authenticated;
grant select on public.portfolio_public to anon, authenticated;
grant insert, update, delete on public.portfolio_public to authenticated;
grant select on public.portfolio_admins to authenticated;
grant select, insert, update on public.portfolio_drafts to authenticated;
grant select, insert on public.portfolio_revisions to authenticated;
grant usage, select on sequence public.portfolio_revisions_id_seq to authenticated;

-- Publicly viewable media only. Uploads are protected by admin-only RLS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', true, 5242880,
  array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

create policy "portfolio admins upload images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portfolio-media' and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "portfolio admins read media listing" on storage.objects
  for select to authenticated
  using (bucket_id = 'portfolio-media' and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));
create policy "portfolio admins delete media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'portfolio-media' and exists (select 1 from public.portfolio_admins a where a.user_id = (select auth.uid())));

-- After creating an Auth user manually, grant admin permission:
-- insert into public.portfolio_admins(user_id)
-- select id from auth.users where email = 'YOUR_VERIFIED_ADMIN_EMAIL';
