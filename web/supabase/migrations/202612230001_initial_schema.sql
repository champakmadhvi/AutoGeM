-- AutoGeM initial Supabase schema.
-- Apply through Supabase SQL Editor or Supabase CLI after configuring the project.
create extension if not exists pgcrypto;

create table if not exists public.business_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  legal_name text not null default '',
  organisation_type text not null default 'Private Limited Company',
  gstin text not null default '',
  pan text not null default '',
  udyam_number text not null default '',
  operating_state text not null default 'Maharashtra',
  supply_categories text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supply_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.tender_shortlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tender_reference text not null,
  tender_title text not null default '',
  buyer_name text not null default '',
  bid_end_date timestamptz,
  source_url text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, tender_reference)
);

create table if not exists public.business_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  original_name text not null,
  content_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 15728640),
  category text not null default 'Other',
  created_at timestamptz not null default now()
);

create index if not exists tender_shortlists_user_end_date_idx
  on public.tender_shortlists (user_id, bid_end_date);
create index if not exists business_documents_user_created_idx
  on public.business_documents (user_id, created_at desc);

-- Seed a profile row for every new Supabase Auth user.
-- A fixed empty search_path plus schema-qualified references prevents object shadowing.
create or replace function public.handle_new_autogem_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.business_profiles (user_id, legal_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'business_name', ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- This function is trigger-only; it must not be callable through the Data API.
revoke all on function public.handle_new_autogem_user()
  from public, anon, authenticated, service_role, supabase_auth_admin;

drop trigger if exists on_auth_user_created_autogem on auth.users;
create trigger on_auth_user_created_autogem
after insert on auth.users
for each row execute function public.handle_new_autogem_user();

alter table public.business_profiles enable row level security;
alter table public.supply_categories enable row level security;
alter table public.tender_shortlists enable row level security;
alter table public.business_documents enable row level security;

drop policy if exists "Users manage own business profile" on public.business_profiles;
create policy "Users manage own business profile" on public.business_profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own supply categories" on public.supply_categories;
create policy "Users manage own supply categories" on public.supply_categories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own tender shortlists" on public.tender_shortlists;
create policy "Users manage own tender shortlists" on public.tender_shortlists
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own document metadata" on public.business_documents;
create policy "Users manage own document metadata" on public.business_documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-documents',
  'business-documents',
  false,
  15728640,
  array[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/msword',
    'application/vnd.ms-excel',
    'text/csv'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users access own business documents" on storage.objects;
create policy "Users access own business documents" on storage.objects
  for all to authenticated
  using (bucket_id = 'business-documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'business-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Timestamp updates are also trigger-only, not public RPC functions.
revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists business_profiles_set_updated_at on public.business_profiles;
create trigger business_profiles_set_updated_at
before update on public.business_profiles
for each row execute function public.set_updated_at();
