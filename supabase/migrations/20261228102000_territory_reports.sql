-- Local territory reports for hamlet and RT/RW officers.
create table if not exists public.territory_reports (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  territory_id uuid not null references public.territorial_units(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  title text not null,
  category text not null default 'general',
  description text not null,
  status text not null default 'submitted' check(status in ('submitted','in_review','acknowledged','rejected')),
  response text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists territory_reports_scope_idx
  on public.territory_reports(village_id,territory_id,status,created_at desc);
alter table public.territory_reports enable row level security;
drop policy if exists territory_reports_read_scoped on public.territory_reports;
create policy territory_reports_read_scoped on public.territory_reports
for select to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
  or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and app_private.in_territory(territory_id))
);
drop policy if exists territory_reports_create_local on public.territory_reports;
create policy territory_reports_create_local on public.territory_reports
for insert to authenticated with check (
  created_by = (select auth.uid())
  and app_private.has_role(village_id,array['hamlet_head','rt_rw'])
  and app_private.in_territory(territory_id)
);
drop policy if exists territory_reports_update_staff on public.territory_reports;
create policy territory_reports_update_staff on public.territory_reports
for update to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
) with check (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
);
grant select,insert,update on public.territory_reports to authenticated;
drop trigger if exists territory_reports_set_updated_at on public.territory_reports;
create trigger territory_reports_set_updated_at before update on public.territory_reports
for each row execute function public.set_updated_at();
drop trigger if exists territory_reports_audit_log on public.territory_reports;
create trigger territory_reports_audit_log after insert or update or delete on public.territory_reports
for each row execute function public.write_village_audit_log();
insert into public.role_permissions(role,permission) values
('hamlet_head','reports:create'),
('rt_rw','reports:create'),
('village_admin','reports:manage'),
('village_secretary','reports:manage')
on conflict do nothing;
