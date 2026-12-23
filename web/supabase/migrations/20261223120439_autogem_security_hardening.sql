-- Harden AutoGeM trigger functions and ownership policies.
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

revoke all on function public.handle_new_autogem_user()
  from public, anon, authenticated, service_role, supabase_auth_admin;

alter function public.set_updated_at() set search_path = '';
revoke all on function public.set_updated_at() from public, anon, authenticated;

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

drop policy if exists "Users access own business documents" on storage.objects;
create policy "Users access own business documents" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'business-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'business-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- The Supabase platform event-trigger function is trigger-only, not a public RPC.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
