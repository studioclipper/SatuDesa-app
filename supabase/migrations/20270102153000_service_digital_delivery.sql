create table if not exists public.service_digital_deliveries (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  delivered_by uuid references auth.users(id) on delete set null,
  status text not null default 'available' check(status in ('available','revoked')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists service_digital_deliveries_recipient_idx on public.service_digital_deliveries(recipient_id,created_at desc);
alter table public.service_digital_deliveries enable row level security;
drop policy if exists service_digital_delivery_read on public.service_digital_deliveries;
create policy service_digital_delivery_read on public.service_digital_deliveries for select to authenticated using (
  app_private.is_platform_admin() or recipient_id=auth.uid()
  or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
);
drop policy if exists service_digital_delivery_insert on public.service_digital_deliveries;
create policy service_digital_delivery_insert on public.service_digital_deliveries for insert to authenticated with check (
  delivered_by=auth.uid() and (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']))
);
drop policy if exists service_digital_delivery_update on public.service_digital_deliveries;
create policy service_digital_delivery_update on public.service_digital_deliveries for update to authenticated using (
  app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
) with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary']));
grant select,insert,update on public.service_digital_deliveries to authenticated;
