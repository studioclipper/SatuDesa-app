-- Public village registration with platform-admin approval.
create table if not exists public.village_registration_requests (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references auth.users(id) on delete cascade,
  applicant_name text not null,
  email text not null,
  phone text not null,
  village_name text not null,
  village_code text not null,
  province_name text not null,
  regency_name text not null,
  district_name text not null,
  address text not null,
  requested_role public.village_role not null check (requested_role in ('village_admin','village_head')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_village_id uuid references public.villages(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists village_registration_status_created_idx
  on public.village_registration_requests(status, created_at desc);
create unique index if not exists village_registration_pending_code_uidx
  on public.village_registration_requests(lower(village_code)) where status = 'pending';
create unique index if not exists village_registration_pending_name_district_uidx
  on public.village_registration_requests(lower(village_name), lower(district_name)) where status = 'pending';
alter table public.village_registration_requests enable row level security;
revoke all on public.village_registration_requests from anon, authenticated;
grant select, insert, update, delete on public.village_registration_requests to service_role;

create or replace function public.review_village_registration(
  p_registration_id uuid,
  p_reviewed_by uuid,
  p_decision text,
  p_review_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.village_registration_requests%rowtype;
  new_village_id uuid;
  new_village public.villages%rowtype;
begin
  if p_decision not in ('approved','rejected') then
    raise exception 'Keputusan tidak valid.';
  end if;
  select * into request_row
  from public.village_registration_requests
  where id = p_registration_id
  for update;
  if not found then raise exception 'Pendaftaran desa tidak ditemukan.'; end if;
  if request_row.status <> 'pending' then raise exception 'Pendaftaran ini sudah diproses.'; end if;

  if p_decision = 'rejected' then
    update public.village_registration_requests
      set status = 'rejected', review_note = nullif(trim(p_review_note), ''),
          reviewed_by = p_reviewed_by, reviewed_at = now(), updated_at = now()
      where id = p_registration_id;
    return jsonb_build_object('status','rejected');
  end if;

  insert into public.villages(
    code, name, province_name, regency_name, district_name, address
  ) values (
    upper(trim(request_row.village_code)), request_row.village_name,
    request_row.province_name, request_row.regency_name,
    request_row.district_name, request_row.address
  ) returning id into new_village_id;

  insert into public.village_memberships(village_id,user_id,role,is_active)
    values(new_village_id,request_row.applicant_id,request_row.requested_role,true);

  update public.village_registration_requests
    set status = 'approved', review_note = nullif(trim(p_review_note), ''),
        reviewed_by = p_reviewed_by, reviewed_at = now(),
        created_village_id = new_village_id, updated_at = now()
    where id = p_registration_id;

  select * into new_village from public.villages where id = new_village_id;
  insert into public.audit_logs(village_id,actor_user_id,action,resource_type,resource_id,metadata)
    values(new_village_id,p_reviewed_by,'village_registration_approved',
      'village_registration',p_registration_id::text,
      jsonb_build_object('requested_role',request_row.requested_role));

  return jsonb_build_object('status','approved','village_id',new_village.id,'village_name',new_village.name);
end;
$$;
revoke all on function public.review_village_registration(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.review_village_registration(uuid,uuid,text,text) to service_role;
