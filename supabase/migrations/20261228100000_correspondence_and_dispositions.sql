-- Complete village secretary workflows: correspondence register and request dispositions.
create table if not exists public.village_correspondence (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  direction text not null check (direction in ('incoming','outgoing')),
  register_number text not null,
  subject text not null,
  sender text,
  recipient text,
  letter_date date not null default current_date,
  status text not null default 'registered' check (status in ('draft','registered','dispatched','archived')),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (village_id, direction, register_number)
);
create index if not exists village_correspondence_village_date_idx
  on public.village_correspondence(village_id, letter_date desc);

create table if not exists public.request_dispositions (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  assigned_to uuid references auth.users(id) on delete set null,
  instruction text not null,
  status text not null default 'pending' check (status in ('pending','in_progress','done','cancelled')),
  due_date date,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists request_dispositions_village_status_idx
  on public.request_dispositions(village_id,status,created_at desc);

alter table public.village_correspondence enable row level security;
alter table public.request_dispositions enable row level security;

drop policy if exists correspondence_read_staff on public.village_correspondence;
create policy correspondence_read_staff on public.village_correspondence
for select to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
);
drop policy if exists correspondence_manage_secretary on public.village_correspondence;
create policy correspondence_manage_secretary on public.village_correspondence
for all to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
) with check (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
);

drop policy if exists dispositions_read_staff on public.request_dispositions;
create policy dispositions_read_staff on public.request_dispositions
for select to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
);
drop policy if exists dispositions_manage_secretary on public.request_dispositions;
create policy dispositions_manage_secretary on public.request_dispositions
for all to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
) with check (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_secretary'])
);

grant select,insert,update,delete on public.village_correspondence to authenticated;
grant select,insert,update,delete on public.request_dispositions to authenticated;

drop trigger if exists village_correspondence_set_updated_at on public.village_correspondence;
create trigger village_correspondence_set_updated_at before update on public.village_correspondence
for each row execute function public.set_updated_at();
drop trigger if exists request_dispositions_set_updated_at on public.request_dispositions;
create trigger request_dispositions_set_updated_at before update on public.request_dispositions
for each row execute function public.set_updated_at();

drop trigger if exists correspondence_audit_log on public.village_correspondence;
create trigger correspondence_audit_log after insert or update or delete on public.village_correspondence
for each row execute function public.write_village_audit_log();
drop trigger if exists dispositions_audit_log on public.request_dispositions;
create trigger dispositions_audit_log after insert or update or delete on public.request_dispositions
for each row execute function public.write_village_audit_log();

insert into public.role_permissions(role,permission) values
('village_secretary','correspondence:manage'),
('village_secretary','dispositions:manage'),
('village_head','dispositions:read'),
('village_admin','correspondence:read'),
('village_admin','dispositions:read'),
('operator','dispositions:read')
on conflict do nothing;
