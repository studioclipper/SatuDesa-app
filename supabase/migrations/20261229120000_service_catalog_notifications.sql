-- Service catalogue and in-app notifications for the village service workflow.
create table if not exists public.village_service_catalog (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  code text not null,
  name text not null,
  description text not null default '',
  requirements jsonb not null default '[]'::jsonb,
  estimated_days integer not null default 3 check (estimated_days between 0 and 365),
  fee_amount numeric(14,2) not null default 0 check (fee_amount >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (village_id, code)
);
create index if not exists village_service_catalog_active_idx
  on public.village_service_catalog(village_id, is_active, name);
alter table public.service_requests
  add column if not exists service_catalog_id uuid references public.village_service_catalog(id) on delete set null;
alter table public.village_service_catalog enable row level security;
drop policy if exists service_catalog_read on public.village_service_catalog;
create policy service_catalog_read on public.village_service_catalog for select to authenticated using (
  app_private.is_platform_admin()
  or (is_active = true and app_private.has_role(village_id,array['citizen']))
  or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator','hamlet_head','rt_rw'])
);
drop policy if exists service_catalog_manage on public.village_service_catalog;
create policy service_catalog_manage on public.village_service_catalog for all to authenticated using (
  app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin'])
) with check (
  app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin'])
);
grant select,insert,update,delete on public.village_service_catalog to authenticated;
drop trigger if exists village_service_catalog_set_updated_at on public.village_service_catalog;
create trigger village_service_catalog_set_updated_at before update on public.village_service_catalog
for each row execute function public.set_updated_at();

drop trigger if exists service_catalog_audit_log on public.village_service_catalog;
create trigger service_catalog_audit_log after insert or update or delete on public.village_service_catalog
for each row execute function public.write_village_audit_log();

alter table public.residents add column if not exists nik_hash text;
create unique index if not exists residents_village_nik_hash_unique
  on public.residents(village_id, nik_hash) where nik_hash is not null;
grant select (nik_hash) on public.residents to authenticated;
grant insert (nik_hash) on public.residents to authenticated;
grant update (nik_hash) on public.residents to authenticated;

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  village_id uuid references public.villages(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  resource_type text,
  resource_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists user_notifications_recipient_created_idx
  on public.user_notifications(recipient_id, created_at desc);
alter table public.user_notifications enable row level security;
drop policy if exists user_notifications_read_own on public.user_notifications;
create policy user_notifications_read_own on public.user_notifications for select to authenticated
using (recipient_id = auth.uid());
drop policy if exists user_notifications_update_own on public.user_notifications;
create policy user_notifications_update_own on public.user_notifications for update to authenticated
using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
grant select on public.user_notifications to authenticated;
revoke update on public.user_notifications from authenticated;
grant update(is_read) on public.user_notifications to authenticated;

create or replace function public.notify_service_request_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.applicant_id is not null then
    insert into public.user_notifications(village_id,recipient_id,title,message,resource_type,resource_id)
    values(new.village_id,new.applicant_id,'Status permohonan diperbarui',
      'Permohonan "' || coalesce(new.subject,new.service_type,'Layanan') || '" sekarang berstatus ' || new.status || '.',
      'service_request',new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists service_request_notify_status on public.service_requests;
create trigger service_request_notify_status after update of status on public.service_requests
for each row execute function public.notify_service_request_status_change();

create or replace function public.notify_complaint_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.reporter_id is not null then
    insert into public.user_notifications(village_id,recipient_id,title,message,resource_type,resource_id)
    values(new.village_id,new.reporter_id,'Status pengaduan diperbarui',
      'Pengaduan "' || coalesce(new.subject,'Pengaduan') || '" sekarang berstatus ' || new.status || '.',
      'complaint',new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists complaint_notify_status on public.complaints;
create trigger complaint_notify_status after update of status on public.complaints
for each row execute function public.notify_complaint_status_change();

insert into public.role_permissions(role,permission) values
('village_admin','services:manage'),('citizen','services:read')
on conflict do nothing;
