create extension if not exists pgcrypto;
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

create type public.village_role as enum (
  'village_admin','village_head','village_secretary','operator',
  'section_officer','hamlet_head','rt_rw','citizen'
);

create table public.villages (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  province_name text,
  regency_name text,
  district_name text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.village_memberships (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.village_role not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (village_id, user_id)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  village_id uuid references public.villages(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create index village_memberships_user_village_idx
  on public.village_memberships(user_id, village_id) where is_active;
create index audit_logs_village_created_idx
  on public.audit_logs(village_id, created_at desc);

-- Restricted helpers: SECURITY DEFINER is isolated in a non-exposed schema,
-- uses auth.uid() only, and cannot enumerate other tenants.
create or replace function app_private.is_platform_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins pa where pa.user_id = (select auth.uid()));
$$;

create or replace function app_private.is_village_member(target_village_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.village_memberships vm
    where vm.user_id = (select auth.uid())
      and vm.village_id = target_village_id and vm.is_active
  );
$$;

create or replace function app_private.has_village_role(
  target_village_id uuid, allowed_roles public.village_role[]
)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.village_memberships vm
    where vm.user_id = (select auth.uid())
      and vm.village_id = target_village_id and vm.is_active
      and vm.role = any(allowed_roles)
  );
$$;

revoke all on function app_private.is_platform_admin() from public, anon;
revoke all on function app_private.is_village_member(uuid) from public, anon;
revoke all on function app_private.has_village_role(uuid, public.village_role[]) from public, anon;
grant execute on function app_private.is_platform_admin() to authenticated;
grant execute on function app_private.is_village_member(uuid) to authenticated;
grant execute on function app_private.has_village_role(uuid, public.village_role[]) to authenticated;

alter table public.villages enable row level security;
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.village_memberships enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_self_or_platform_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select app_private.is_platform_admin()));

create policy "profiles_update_self" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "villages_select_member_or_platform_admin" on public.villages
for select to authenticated
using ((select app_private.is_village_member(id)) or (select app_private.is_platform_admin()));

create policy "memberships_select_scoped" on public.village_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or (select app_private.is_platform_admin())
  or (select app_private.has_village_role(
    village_id, array['village_admin','village_head','village_secretary']::public.village_role[]
  ))
);

create policy "memberships_manage_admin" on public.village_memberships
for all to authenticated
using (
  (select app_private.is_platform_admin())
  or (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
)
with check (
  (select app_private.is_platform_admin())
  or (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
);

create policy "platform_admins_select_self" on public.platform_admins
for select to authenticated
using (user_id = (select auth.uid()));

create policy "audit_logs_select_admins" on public.audit_logs
for select to authenticated
using (
  (select app_private.is_platform_admin())
  or (village_id is not null and (select app_private.has_village_role(
    village_id, array['village_admin','village_head']::public.village_role[]
  )))
);

-- No client write policy for platform_admins or audit_logs.
-- Provision platform admins through a trusted operator workflow only.