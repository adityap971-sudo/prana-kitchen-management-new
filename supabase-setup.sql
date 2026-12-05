-- PRANA KITCHEN MANAGEMENT SYSTEM v1.0
-- Run once in Supabase SQL Editor for the NEW application database.
-- Safe profile authorization pattern: SECURITY DEFINER helper functions avoid RLS recursion.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'cook_helper'
    check (role in ('admin','owner','manager','cdp','leader','cook','cook_helper','cashier','service')),
  created_at timestamptz not null default now()
);

-- Normalize role constraint when reusing an earlier Prana Kitchen profiles table.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','owner','manager','cdp','leader','cook','cook_helper','cashier','service'));

create table if not exists public.prana_entries (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('sop','recipes','inventory','suppliers','purchasing','waste','qc','attendance','kpi','training','pos')),
  title text not null default '',
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists prana_entries_module_created_idx on public.prana_entries(module, created_at desc);
create index if not exists prana_entries_created_by_idx on public.prana_entries(created_by);

create or replace function public.prana_handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name',''), 'cook_helper')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_prana on auth.users;
create trigger on_auth_user_created_prana after insert on auth.users
for each row execute procedure public.prana_handle_new_user();

insert into public.profiles(id, full_name, role)
select id, coalesce(raw_user_meta_data ->> 'full_name',''), 'cook_helper'
from auth.users on conflict (id) do nothing;

-- SECURITY DEFINER functions read profiles as the function owner, not as the calling user.
-- This is the key protection against "infinite recursion detected in policy for relation profiles".
create or replace function public.prana_current_role()
returns text language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) limit 1;
$$;

create or replace function public.prana_is_manager()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.prana_current_role() in ('admin','manager'), false);
$$;

create or replace function public.prana_can_write(p_module text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case public.prana_current_role()
    when 'admin' then true when 'manager' then true when 'cdp' then true
    when 'leader' then p_module in ('sop','inventory','waste','qc','training')
    when 'cook' then p_module in ('sop','waste','qc','training')
    when 'cook_helper' then p_module in ('sop','waste','training')
    when 'cashier' then p_module in ('pos','attendance')
    when 'service' then p_module in ('pos','attendance','sop')
    else false end;
$$;

alter table public.profiles enable row level security;
alter table public.prana_entries enable row level security;

-- Remove legacy and current policy names before recreating them.
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
    where schemaname='public' and tablename in ('profiles','prana_entries')
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy prana_profiles_select on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.prana_is_manager());
create policy prana_profiles_update on public.profiles for update to authenticated
using (public.prana_is_manager()) with check (public.prana_is_manager());

create policy prana_entries_select on public.prana_entries for select to authenticated
using (true);
create policy prana_entries_insert on public.prana_entries for insert to authenticated
with check (public.prana_can_write(module) and (created_by is null or created_by = (select auth.uid())));
create policy prana_entries_update on public.prana_entries for update to authenticated
using (public.prana_can_write(module)) with check (public.prana_can_write(module));
create policy prana_entries_delete on public.prana_entries for delete to authenticated
using (public.prana_is_manager());

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.prana_entries to authenticated;
grant execute on function public.prana_current_role() to authenticated;
grant execute on function public.prana_is_manager() to authenticated;
grant execute on function public.prana_can_write(text) to authenticated;

-- IMPORTANT: Register the first account on the website, then run this once.
-- Replace the email below with the actual owner/admin email.
-- update public.profiles p set role='admin'
-- from auth.users u where p.id=u.id and lower(u.email)=lower('YOUR_ADMIN_EMAIL');
