-- Digital public service workflow: tracking, QR verification, pickup, delivery,
-- findings, surveys, and provider-backed signature/payment hand-off records.
create table if not exists public.service_tracking_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  event_type text not null check (event_type in ('submitted','verified','revision_requested','approved','rejected','signed','payment_pending','payment_confirmed','ready_for_pickup','picked_up','delivery_assigned','out_for_delivery','delivered','completed','note')),
  title text not null,
  description text not null default '',
  visible_to_citizen boolean not null default true,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists service_tracking_request_created_idx on public.service_tracking_events(request_id,created_at);
create table if not exists public.service_document_verifications (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  token_hash text not null unique,
  register_number text not null,
  document_title text not null,
  document_status text not null default 'valid' check(document_status in ('valid','revoked')),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null
);
create index if not exists service_document_verification_request_idx on public.service_document_verifications(request_id);
create table if not exists public.service_pickup_schedules (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  pickup_at timestamptz not null,
  notes text not null default '',
  status text not null default 'scheduled' check(status in ('scheduled','rescheduled','picked_up','cancelled')),
  created_at timestamptz not null default now()
);
create table if not exists public.service_delivery_tasks (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  officer_id uuid references auth.users(id) on delete set null,
  delivery_address text not null,
  delivery_note text not null default '',
  status text not null default 'queued' check(status in ('queued','assigned','out_for_delivery','delivered','failed','cancelled')),
  scheduled_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.service_payments (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null check(amount >= 0),
  currency text not null default 'IDR',
  provider text,
  provider_reference text,
  status text not null default 'not_configured' check(status in ('not_configured','pending','paid','failed','refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create table if not exists public.service_electronic_signatures (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  signer_id uuid references auth.users(id) on delete set null,
  provider text,
  provider_reference text,
  status text not null default 'not_configured' check(status in ('not_configured','pending','signed','failed','revoked')),
  signed_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.service_satisfaction_surveys (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid not null references public.service_requests(id) on delete cascade,
  respondent_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check(rating between 1 and 5),
  feedback text not null default '',
  created_at timestamptz not null default now(),
  unique(request_id,respondent_id)
);
create table if not exists public.service_findings (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  request_id uuid references public.service_requests(id) on delete set null,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'other',
  description text not null,
  status text not null default 'submitted' check(status in ('submitted','reviewing','follow_up','resolved','closed')),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists service_findings_village_status_idx on public.service_findings(village_id,status,created_at desc);

do $$
declare t text;
begin
  foreach t in array array['service_tracking_events','service_document_verifications','service_pickup_schedules','service_delivery_tasks','service_payments','service_electronic_signatures','service_satisfaction_surveys','service_findings'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
end $$;

drop policy if exists service_tracking_read on public.service_tracking_events;
create policy service_tracking_read on public.service_tracking_events for select to authenticated using (
  app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (visible_to_citizen and exists(select 1 from public.service_requests r where r.id=request_id and r.applicant_id=auth.uid()))
);
drop policy if exists service_tracking_staff_insert on public.service_tracking_events;
create policy service_tracking_staff_insert on public.service_tracking_events for insert to authenticated with check (
  actor_id=auth.uid() and (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']))
);
drop policy if exists service_verification_staff_read on public.service_document_verifications;
create policy service_verification_staff_read on public.service_document_verifications for select to authenticated using (
 app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
 or exists(select 1 from public.service_requests r where r.id=request_id and r.applicant_id=auth.uid())
);
drop policy if exists service_verification_staff_write on public.service_document_verifications;
create policy service_verification_staff_write on public.service_document_verifications for all to authenticated using (
 app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
) with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary']));
drop policy if exists service_pickup_scope on public.service_pickup_schedules;
create policy service_pickup_scope on public.service_pickup_schedules for all to authenticated using (
 app_private.is_platform_admin() or applicant_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
) with check (
 app_private.is_platform_admin() or applicant_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
);
drop policy if exists service_delivery_scope on public.service_delivery_tasks;
create policy service_delivery_scope on public.service_delivery_tasks for all to authenticated using (
 app_private.is_platform_admin() or applicant_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
) with check (
 app_private.is_platform_admin() or applicant_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
);
drop policy if exists service_payment_scope on public.service_payments;
create policy service_payment_scope on public.service_payments for select to authenticated using (
 app_private.is_platform_admin() or applicant_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
);
drop policy if exists service_signature_scope on public.service_electronic_signatures;
create policy service_signature_scope on public.service_electronic_signatures for select to authenticated using (
 app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
 or exists(select 1 from public.service_requests r where r.id=request_id and r.applicant_id=auth.uid())
);
drop policy if exists service_survey_scope on public.service_satisfaction_surveys;
create policy service_survey_scope on public.service_satisfaction_surveys for all to authenticated using (
 app_private.is_platform_admin() or respondent_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
) with check (respondent_id=auth.uid() or app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary']));
drop policy if exists service_findings_scope on public.service_findings;
create policy service_findings_scope on public.service_findings for select to authenticated using (
 app_private.is_platform_admin() or reporter_id=auth.uid() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
);
drop policy if exists service_findings_insert on public.service_findings;
create policy service_findings_insert on public.service_findings for insert to authenticated with check (
 reporter_id=auth.uid() and app_private.is_village_member(village_id)
);
drop policy if exists service_findings_staff_update on public.service_findings;
create policy service_findings_staff_update on public.service_findings for update to authenticated using (
 app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
) with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));

grant select,insert on public.service_tracking_events to authenticated;
grant select,insert,update on public.service_document_verifications to authenticated;
grant select,insert,update on public.service_pickup_schedules to authenticated;
grant select,insert,update on public.service_delivery_tasks to authenticated;
grant select on public.service_payments,public.service_electronic_signatures to authenticated;
grant select,insert on public.service_satisfaction_surveys to authenticated;
grant select,insert,update on public.service_findings to authenticated;

create or replace function public.verify_service_document(p_token_hash text)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'valid',v.document_status='valid',
    'status',v.document_status,
    'register_number',v.register_number,
    'document_title',v.document_title,
    'village_name',vl.name,
    'issued_at',v.issued_at
  )
  from public.service_document_verifications v
  join public.villages vl on vl.id=v.village_id
  where v.token_hash=p_token_hash
  limit 1;
$$;
revoke all on function public.verify_service_document(text) from public;
grant execute on function public.verify_service_document(text) to anon,authenticated;

create or replace function public.set_service_finding_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
drop trigger if exists service_findings_updated_at on public.service_findings;
create trigger service_findings_updated_at before update on public.service_findings
for each row execute function public.set_service_finding_updated_at();

insert into public.role_permissions(role,permission) values
('village_admin','services:workflow'),('village_head','services:workflow'),
('village_secretary','services:workflow'),('operator','services:workflow'),
('citizen','services:track:self') on conflict do nothing;
