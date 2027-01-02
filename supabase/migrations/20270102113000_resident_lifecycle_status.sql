-- Resident lifecycle state used by verified civil events.
alter table public.residents
  add column if not exists resident_status text not null default 'active'
  check (resident_status in ('active','moved_out','deceased'));

create index if not exists residents_village_status_idx
  on public.residents(village_id, resident_status);

comment on column public.residents.resident_status is
  'Lifecycle status changed only after an authorized user verifies a resident event.';
