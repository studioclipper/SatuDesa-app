-- P1-P6: role scopes, village modules, citizen services and document metadata.
create extension if not exists pgcrypto;
alter table public.village_memberships drop constraint if exists village_memberships_village_id_user_id_key;
alter table public.village_memberships add column if not exists territory_id uuid;
create unique index if not exists village_memberships_role_scope_uidx on public.village_memberships(village_id,user_id,role) where is_active;

create table public.territorial_units(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,parent_id uuid references public.territorial_units(id) on delete set null,unit_type text not null check(unit_type in ('dusun','rw','rt')),code text not null,name text not null,created_at timestamptz not null default now(),unique(village_id,unit_type,code));
alter table public.village_memberships add constraint village_memberships_territory_id_fkey foreign key(territory_id) references public.territorial_units(id) on delete set null;
create table public.residents(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,territory_id uuid references public.territorial_units(id) on delete set null,user_id uuid references auth.users(id) on delete set null,nik_encrypted text,nik_masked text,full_name text not null,family_number text,gender text,birth_date date,address text,phone text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index residents_village_name_idx on public.residents(village_id,full_name);
create table public.service_requests(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,applicant_id uuid not null references auth.users(id) on delete cascade,territory_id uuid references public.territorial_units(id) on delete set null,service_type text not null,subject text not null,description text not null default '',status text not null default 'submitted' check(status in ('submitted','in_review','needs_revision','approved','rejected','completed')),assigned_to uuid references auth.users(id) on delete set null,reference_number text,decision_note text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index service_requests_village_status_idx on public.service_requests(village_id,status,created_at desc);
create table public.complaints(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,reporter_id uuid not null references auth.users(id) on delete cascade,territory_id uuid references public.territorial_units(id) on delete set null,subject text not null,description text not null,category text,status text not null default 'submitted' check(status in ('submitted','in_review','resolved','rejected')),response text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.announcements(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,author_id uuid references auth.users(id) on delete set null,title text not null,summary text not null default '',body text not null default '',status text not null default 'draft' check(status in ('draft','published','archived')),published_at timestamptz,created_at timestamptz not null default now());
create table public.documents(id uuid primary key default gen_random_uuid(),village_id uuid not null references public.villages(id) on delete cascade,uploaded_by uuid references auth.users(id) on delete set null,title text not null,category text not null default 'general',drive_file_id text not null,mime_type text,size_bytes bigint,created_at timestamptz not null default now());
create table public.service_approvals(id uuid primary key default gen_random_uuid(),request_id uuid not null references public.service_requests(id) on delete cascade,actor_id uuid not null references auth.users(id) on delete cascade,decision text not null check(decision in ('approved','rejected','needs_revision')),note text,created_at timestamptz not null default now());
create table public.role_permissions(role text not null,permission text not null,primary key(role,permission));
insert into public.role_permissions(role,permission) values
('village_admin','village:manage'),('village_admin','members:manage'),('village_admin','residents:write'),('village_admin','requests:process'),('village_admin','documents:manage'),('village_admin','announcements:manage'),('village_admin','audit:read'),
('village_head','requests:approve'),('village_head','reports:read'),('village_head','residents:read'),
('village_secretary','requests:process'),('village_secretary','requests:approve'),('village_secretary','documents:manage'),('village_secretary','announcements:manage'),
('operator','residents:write'),('operator','requests:process'),('operator','documents:manage'),
('hamlet_head','residents:read:territory'),('hamlet_head','reports:create'),('rt_rw','residents:read:territory'),('rt_rw','requests:create'),('rt_rw','complaints:create'),
('citizen','requests:create'),('citizen','requests:read:self'),('citizen','complaints:create'),('citizen','announcements:read') on conflict do nothing;

create or replace function app_private.has_role(target_village uuid,allowed text[]) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.village_memberships vm where vm.user_id=(select auth.uid()) and vm.village_id=target_village and vm.is_active and vm.role::text=any(allowed)); $$;
create or replace function app_private.in_territory(target_territory uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.village_memberships vm where vm.user_id=(select auth.uid()) and vm.is_active and vm.territory_id=target_territory); $$;
revoke all on function app_private.has_role(uuid,text[]) from public,anon;
revoke all on function app_private.in_territory(uuid) from public,anon;
grant execute on function app_private.has_role(uuid,text[]) to authenticated;
grant execute on function app_private.in_territory(uuid) to authenticated;

alter table public.territorial_units enable row level security;
alter table public.residents enable row level security;
alter table public.service_requests enable row level security;
alter table public.complaints enable row level security;
alter table public.announcements enable row level security;
alter table public.documents enable row level security;
alter table public.service_approvals enable row level security;
alter table public.role_permissions enable row level security;

create policy territory_read_scoped on public.territorial_units for select to authenticated using(app_private.is_platform_admin() or app_private.is_village_member(village_id));
create policy territory_admin_write on public.territorial_units for all to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin'])) with check(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin']));
create policy residents_read_scope on public.residents for select to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']) or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and app_private.in_territory(territory_id)) or user_id=auth.uid());
create policy residents_write_staff on public.residents for all to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator'])) with check(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']));
create policy requests_read_scope on public.service_requests for select to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']) or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and app_private.in_territory(territory_id)) or applicant_id=auth.uid());
create policy requests_create_member on public.service_requests for insert to authenticated with check(applicant_id=auth.uid() and app_private.is_village_member(village_id));
create policy requests_update_staff on public.service_requests for update to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])) with check(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy complaints_read_scope on public.complaints for select to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary']) or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and app_private.in_territory(territory_id)) or reporter_id=auth.uid());
create policy complaints_create_member on public.complaints for insert to authenticated with check(reporter_id=auth.uid() and app_private.is_village_member(village_id));
create policy complaints_update_staff on public.complaints for update to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary'])) with check(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']));
create policy announcements_read_published on public.announcements for select to authenticated using(status='published' and app_private.is_village_member(village_id));
create policy announcements_manage on public.announcements for all to authenticated using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary'])) with check(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']));
create policy documents_read_members on public.documents for select to authenticated using(app_private.is_platform_admin() or app_private.is_village_member(village_id));
create policy documents_insert_staff on public.documents for insert to authenticated with check(uploaded_by=auth.uid() and (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary','operator'])));
create policy approvals_read_staff on public.service_approvals for select to authenticated using(exists(select 1 from public.service_requests sr where sr.id=request_id));
create policy approvals_insert_authorized on public.service_approvals for insert to authenticated with check(actor_id=auth.uid() and exists(select 1 from public.service_requests sr where sr.id=request_id and (app_private.is_platform_admin() or app_private.has_role(sr.village_id,array['village_head','village_secretary']))));
create policy role_permissions_read_authenticated on public.role_permissions for select to authenticated using(true);

create or replace function public.handle_new_user_profile() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1))) on conflict(id) do nothing; return new; end; $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users for each row execute procedure public.handle_new_user_profile();

-- Raw NIK must be encrypted by a trusted server-side key-management layer before persistence.
