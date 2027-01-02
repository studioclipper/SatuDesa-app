-- Economic development and village welfare workspace.
create table if not exists public.village_businesses (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 owner_resident_id uuid, name text not null check(char_length(trim(name)) between 2 and 160),
 category text not null check(char_length(trim(category)) between 2 and 80), description text not null default '',
 address text not null default '', contact_phone text not null default '', legal_status text not null default 'not_registered' check(legal_status in ('not_registered','nib','pirt','halal','other')),
 monthly_revenue numeric(18,2) not null default 0 check(monthly_revenue>=0), employee_count integer not null default 0 check(employee_count>=0),
 status text not null default 'active' check(status in ('draft','active','needs_review','inactive')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(id,village_id), foreign key(owner_resident_id,village_id) references public.residents(id,village_id) on delete set null (owner_resident_id)
);
create table if not exists public.village_products (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 business_id uuid, name text not null check(char_length(trim(name)) between 2 and 160), category text not null,
 description text not null default '', price numeric(18,2) not null check(price>=0), stock integer not null default 0 check(stock>=0),
 image_url text, contact_phone text not null default '', status text not null default 'draft' check(status in ('draft','published','inactive','sold_out')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(id,village_id), foreign key(business_id,village_id) references public.village_businesses(id,village_id) on delete set null (business_id)
);
create table if not exists public.village_bumdes_units (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 160), business_type text not null, manager_name text not null default '',
 contact_phone text not null default '', capital numeric(18,2) not null default 0 check(capital>=0),
 revenue numeric(18,2) not null default 0 check(revenue>=0), expenses numeric(18,2) not null default 0 check(expenses>=0),
 notes text not null default '', status text not null default 'active' check(status in ('active','inactive','developing')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.village_welfare_programs (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 name text not null check(char_length(trim(name)) between 3 and 160), category text not null, source text not null default '',
 description text not null default '', starts_on date, ends_on date, quota integer not null default 0 check(quota>=0),
 status text not null default 'draft' check(status in ('draft','active','closed','completed')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_on is null or starts_on is null or ends_on>=starts_on), unique(id,village_id)
);
create table if not exists public.village_welfare_beneficiaries (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 program_id uuid not null, resident_id uuid, family_id uuid, eligibility_note text not null default '',
 status text not null default 'proposed' check(status in ('proposed','verified','approved','received','rejected')),
 verification_note text not null default '', distributed_at timestamptz, created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(program_id,village_id) references public.village_welfare_programs(id,village_id) on delete cascade,
 foreign key(resident_id,village_id) references public.residents(id,village_id) on delete set null (resident_id),
 foreign key(family_id,village_id) references public.resident_families(id,village_id) on delete set null (family_id),
 check(resident_id is not null or family_id is not null)
);
create table if not exists public.village_economic_potentials (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 3 and 160), category text not null,
 description text not null default '', location text not null default '', estimated_value numeric(18,2) not null default 0 check(estimated_value>=0),
 status text not null default 'draft' check(status in ('draft','published','developing','inactive')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.village_empowerment_programs (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 3 and 160), category text not null,
 description text not null default '', organizer text not null default '', starts_on date, ends_on date,
 capacity integer not null default 0 check(capacity>=0), status text not null default 'planned' check(status in ('planned','open','ongoing','completed','cancelled')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_on is null or starts_on is null or ends_on>=starts_on)
);
create table if not exists public.village_job_posts (
 id uuid primary key default gen_random_uuid(), village_id uuid not null references public.villages(id) on delete cascade,
 title text not null check(char_length(trim(title)) between 3 and 160), employer text not null,
 description text not null default '', employment_type text not null default 'full_time' check(employment_type in ('full_time','part_time','contract','internship','training')),
 location text not null default '', contact_phone text not null default '', closes_on date,
 status text not null default 'draft' check(status in ('draft','published','closed','filled')),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists village_businesses_tenant_status_idx on public.village_businesses(village_id,status,created_at desc);
create index if not exists village_products_tenant_status_idx on public.village_products(village_id,status,created_at desc);
create index if not exists village_bumdes_tenant_idx on public.village_bumdes_units(village_id,status);
create index if not exists village_welfare_programs_tenant_idx on public.village_welfare_programs(village_id,status);
create index if not exists village_welfare_beneficiaries_tenant_idx on public.village_welfare_beneficiaries(village_id,status);
create index if not exists village_economic_potentials_tenant_idx on public.village_economic_potentials(village_id,status);
create index if not exists village_empowerment_programs_tenant_idx on public.village_empowerment_programs(village_id,status);
create index if not exists village_job_posts_tenant_idx on public.village_job_posts(village_id,status);
do $$ declare t text; begin
 foreach t in array array['village_businesses','village_products','village_bumdes_units','village_welfare_programs','village_welfare_beneficiaries','village_economic_potentials','village_empowerment_programs','village_job_posts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy %I on public.%I for select to authenticated using (app_private.is_platform_admin() or app_private.has_role(village_id,array[''village_admin'',''village_head'',''village_secretary'',''operator'']))',t||'_staff_read',t);
  execute format('create policy %I on public.%I for insert to authenticated with check (created_by=(select auth.uid()) and (app_private.is_platform_admin() or app_private.has_role(village_id,array[''village_admin'',''village_secretary'',''operator''])))',t||'_staff_insert',t);
  execute format('create policy %I on public.%I for update to authenticated using (app_private.is_platform_admin() or app_private.has_role(village_id,array[''village_admin'',''village_head'',''village_secretary''])) with check (app_private.is_platform_admin() or app_private.has_role(village_id,array[''village_admin'',''village_head'',''village_secretary'']))',t||'_staff_update',t);
  execute format('create policy %I on public.%I for delete to authenticated using (app_private.is_platform_admin() or app_private.has_role(village_id,array[''village_admin'']))',t||'_staff_delete',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
-- Merge staff and citizen visibility into one permissive policy per public catalogue table.
-- This avoids overlapping permissive SELECT policies while keeping beneficiary data staff-only.
drop policy village_products_staff_read on public.village_products;
create policy village_products_staff_read on public.village_products for select to authenticated
using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (status='published' and app_private.has_role(village_id,array['citizen'])));
drop policy village_job_posts_staff_read on public.village_job_posts;
create policy village_job_posts_staff_read on public.village_job_posts for select to authenticated
using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (status='published' and app_private.has_role(village_id,array['citizen'])));
drop policy village_economic_potentials_staff_read on public.village_economic_potentials;
create policy village_economic_potentials_staff_read on public.village_economic_potentials for select to authenticated
using(app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (status='published' and app_private.has_role(village_id,array['citizen'])));
do $$ declare t text; begin
 foreach t in array array['village_businesses','village_products','village_bumdes_units','village_welfare_programs','village_welfare_beneficiaries','village_economic_potentials','village_empowerment_programs','village_job_posts'] loop
  execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()',t||'_set_updated_at',t);
  execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.write_village_audit_log()',t||'_audit',t);
 end loop;
end $$;
