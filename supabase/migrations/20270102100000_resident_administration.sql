-- Resident administration: household registry and civil-status events.
alter table public.residents
  add column if not exists family_relationship text;

create unique index if not exists residents_id_village_unique
  on public.residents(id, village_id);

create table if not exists public.resident_families (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  family_number text not null check (char_length(family_number) = 16 and family_number !~ '[^0-9]'),
  head_resident_id uuid,
  territory_id uuid references public.territorial_units(id) on delete set null,
  address text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (village_id, family_number),
  unique (id, village_id),
  constraint resident_families_head_same_village
    foreign key (head_resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create table if not exists public.resident_family_members (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null,
  family_id uuid not null,
  resident_id uuid not null,
  relationship text not null check (char_length(trim(relationship)) between 2 and 40),
  is_head boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, resident_id),
  unique (resident_id),
  foreign key (family_id, village_id)
    references public.resident_families(id, village_id) on delete cascade,
  foreign key (resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create table if not exists public.resident_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  resident_id uuid not null,
  event_type text not null check (event_type in ('birth','death','move_in','move_out','marriage','divorce','correction')),
  event_date date not null,
  reference_number text,
  notes text not null default '',
  status text not null default 'recorded' check (status in ('recorded','verified','rejected')),
  created_by uuid not null references auth.users(id),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create index if not exists resident_families_village_idx
  on public.resident_families(village_id, family_number);
create index if not exists resident_family_members_family_idx
  on public.resident_family_members(family_id);
create index if not exists resident_events_village_date_idx
  on public.resident_events(village_id, event_date desc);
create index if not exists resident_events_resident_idx
  on public.resident_events(resident_id, event_date desc);

alter table public.resident_families enable row level security;
alter table public.resident_family_members enable row level security;
alter table public.resident_events enable row level security;

create policy resident_families_read on public.resident_families for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and exists (
    select 1 from public.residents r where r.id = resident_families.head_resident_id
      and r.territory_id is not null and app_private.in_territory(r.territory_id)
  )));
create policy resident_families_manage on public.resident_families for all to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']));

create policy resident_family_members_read on public.resident_family_members for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy resident_family_members_manage on public.resident_family_members for all to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']));

create policy resident_events_read on public.resident_events for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy resident_events_create on public.resident_events for insert to authenticated
with check (created_by = (select auth.uid()) and
  (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary','operator'])));
create policy resident_events_update on public.resident_events for update to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']));

grant select, insert, update, delete on public.resident_families to authenticated;
grant select, insert, update, delete on public.resident_family_members to authenticated;
grant select, insert, update on public.resident_events to authenticated;
grant select (family_relationship) on public.residents to authenticated;
grant update (family_relationship) on public.residents to authenticated;

create trigger resident_families_set_updated_at before update on public.resident_families
for each row execute function public.set_updated_at();
create trigger resident_events_set_updated_at before update on public.resident_events
for each row execute function public.set_updated_at();
create trigger resident_families_audit after insert or update or delete on public.resident_families
for each row execute function public.write_village_audit_log();
create trigger resident_family_members_audit after insert or update or delete on public.resident_family_members
for each row execute function public.write_village_audit_log();
create trigger resident_events_audit after insert or update on public.resident_events
for each row execute function public.write_village_audit_log();
),
  head_resident_id uuid,
  territory_id uuid references public.territorial_units(id) on delete set null,
  address text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (village_id, family_number),
  unique (id, village_id),
  constraint resident_families_head_same_village
    foreign key (head_resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create table if not exists public.resident_family_members (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null,
  family_id uuid not null,
  resident_id uuid not null,
  relationship text not null check (char_length(trim(relationship)) between 2 and 40),
  is_head boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, resident_id),
  unique (resident_id),
  foreign key (family_id, village_id)
    references public.resident_families(id, village_id) on delete cascade,
  foreign key (resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create table if not exists public.resident_events (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  resident_id uuid not null,
  event_type text not null check (event_type in ('birth','death','move_in','move_out','marriage','divorce','correction')),
  event_date date not null,
  reference_number text,
  notes text not null default '',
  status text not null default 'recorded' check (status in ('recorded','verified','rejected')),
  created_by uuid not null references auth.users(id),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resident_id, village_id)
    references public.residents(id, village_id) on delete cascade
);

create index if not exists resident_families_village_idx
  on public.resident_families(village_id, family_number);
create index if not exists resident_family_members_family_idx
  on public.resident_family_members(family_id);
create index if not exists resident_events_village_date_idx
  on public.resident_events(village_id, event_date desc);
create index if not exists resident_events_resident_idx
  on public.resident_events(resident_id, event_date desc);

alter table public.resident_families enable row level security;
alter table public.resident_family_members enable row level security;
alter table public.resident_events enable row level security;

create policy resident_families_read on public.resident_families for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator'])
  or (app_private.has_role(village_id,array['hamlet_head','rt_rw']) and exists (
    select 1 from public.residents r where r.id = resident_families.head_resident_id
      and r.territory_id is not null and app_private.in_territory(r.territory_id)
  )));
create policy resident_families_manage on public.resident_families for all to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']));

create policy resident_family_members_read on public.resident_family_members for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy resident_family_members_manage on public.resident_family_members for all to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','operator']));

create policy resident_events_read on public.resident_events for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy resident_events_create on public.resident_events for insert to authenticated
with check (created_by = (select auth.uid()) and
  (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary','operator'])));
create policy resident_events_update on public.resident_events for update to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']));

grant select, insert, update, delete on public.resident_families to authenticated;
grant select, insert, update, delete on public.resident_family_members to authenticated;
grant select, insert, update on public.resident_events to authenticated;
grant select (family_relationship) on public.residents to authenticated;
grant update (family_relationship) on public.residents to authenticated;

create trigger resident_families_set_updated_at before update on public.resident_families
for each row execute function public.set_updated_at();
create trigger resident_events_set_updated_at before update on public.resident_events
for each row execute function public.set_updated_at();
create trigger resident_families_audit after insert or update or delete on public.resident_families
for each row execute function public.write_village_audit_log();
create trigger resident_family_members_audit after insert or update or delete on public.resident_family_members
for each row execute function public.write_village_audit_log();
create trigger resident_events_audit after insert or update on public.resident_events
for each row execute function public.write_village_audit_log();
