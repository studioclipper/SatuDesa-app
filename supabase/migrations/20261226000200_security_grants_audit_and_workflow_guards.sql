-- Harden the initial P0/P1-P6 schema before connecting a production SatuDesa project.
-- This migration is additive and does not delete application data.

-- Explicit Data API grants: RLS controls rows; SQL privileges control table/column access.
-- Start from no client table grants, then grant only the operations below.
-- This keeps the Data API surface least-privileged even when project defaults change.
revoke all privileges on all tables in schema public from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all privileges on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all privileges on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all privileges on functions from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

grant usage on schema public to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, updated_at) on public.profiles to authenticated;

grant select on public.villages to authenticated;
grant insert, update, delete on public.villages to authenticated;

grant select on public.platform_admins to authenticated;

grant select, insert, update, delete on public.village_memberships to authenticated;

grant select, insert, update, delete on public.territorial_units to authenticated;

-- Do not expose encrypted NIK ciphertext through the Data API. Decryption belongs
-- in a trusted server-side service with a separately managed encryption key.
revoke all on public.residents from anon, authenticated;
grant select (
  id, village_id, territory_id, user_id, nik_masked, full_name,
  family_number, gender, birth_date, address, phone, created_at, updated_at
) on public.residents to authenticated;
grant insert (
  village_id, territory_id, user_id, nik_masked, full_name,
  family_number, gender, birth_date, address, phone
) on public.residents to authenticated;
grant update (
  territory_id, user_id, nik_masked, full_name, family_number,
  gender, birth_date, address, phone, updated_at
) on public.residents to authenticated;

grant select on public.service_requests to authenticated;
grant insert (village_id, applicant_id, territory_id, service_type, subject, description) on public.service_requests to authenticated;
grant update (status, assigned_to, decision_note, updated_at) on public.service_requests to authenticated;

grant select on public.complaints to authenticated;
grant insert (village_id, reporter_id, territory_id, subject, description, category) on public.complaints to authenticated;
grant update (status, response, updated_at) on public.complaints to authenticated;

grant select on public.announcements to authenticated;
grant insert (village_id, author_id, title, summary, body, status, published_at) on public.announcements to authenticated;
grant update (title, summary, body, status, published_at) on public.announcements to authenticated;
grant delete on public.announcements to authenticated;

grant select on public.documents to authenticated;
grant insert (village_id, uploaded_by, title, category, drive_file_id, mime_type, size_bytes) on public.documents to authenticated;

grant select on public.service_approvals to authenticated;
revoke insert, update, delete on public.service_approvals from anon, authenticated;
drop policy if exists approvals_insert_authorized on public.service_approvals;

grant select on public.role_permissions to authenticated;
grant select on public.audit_logs to authenticated;

-- Membership managers may not promote another account to village_admin.
-- Only a platform administrator can create or change village-admin memberships.
drop policy if exists memberships_manage_admin on public.village_memberships;
drop policy if exists memberships_manage_platform_admin on public.village_memberships;
drop policy if exists memberships_manage_village_admin_limited on public.village_memberships;

create policy memberships_manage_platform_admin on public.village_memberships
for all to authenticated
using ((select app_private.is_platform_admin()))
with check ((select app_private.is_platform_admin()));

create policy memberships_manage_village_admin_limited on public.village_memberships
for all to authenticated
using (
  (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
  and user_id <> (select auth.uid())
  and role in ('operator','hamlet_head','rt_rw','citizen')
)
with check (
  (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
  and user_id <> (select auth.uid())
  and role in ('operator','hamlet_head','rt_rw','citizen')
);

-- Village creation and global village maintenance are platform-admin operations.
drop policy if exists villages_manage_platform_admin on public.villages;
create policy villages_manage_platform_admin on public.villages
for all to authenticated
using ((select app_private.is_platform_admin()))
with check ((select app_private.is_platform_admin()));

-- Updated timestamps are maintained by the database, not by browser input.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists villages_set_updated_at on public.villages;
create trigger villages_set_updated_at before update on public.villages
for each row execute function public.set_updated_at();

drop trigger if exists residents_set_updated_at on public.residents;
create trigger residents_set_updated_at before update on public.residents
for each row execute function public.set_updated_at();

drop trigger if exists service_requests_set_updated_at on public.service_requests;
create trigger service_requests_set_updated_at before update on public.service_requests
for each row execute function public.set_updated_at();

drop trigger if exists complaints_set_updated_at on public.complaints;
create trigger complaints_set_updated_at before update on public.complaints
for each row execute function public.set_updated_at();

-- Enforce immutable ownership and role-based status transitions at database level.
-- This protects direct Data API calls as well as application route handlers.
create or replace function public.guard_service_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
begin
  if new.village_id is distinct from old.village_id
    or new.applicant_id is distinct from old.applicant_id
    or new.territory_id is distinct from old.territory_id
    or new.service_type is distinct from old.service_type
    or new.subject is distinct from old.subject
    or new.description is distinct from old.description
    or new.reference_number is distinct from old.reference_number then
    raise exception 'Core request details are immutable after submission';
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    if not app_private.is_platform_admin()
      and not app_private.has_role(new.village_id, array['village_admin','village_secretary','operator']) then
      raise exception 'Role cannot assign this request';
    end if;
    if new.assigned_to is not null and not exists (
      select 1 from public.village_memberships vm
      where vm.village_id = new.village_id
        and vm.user_id = new.assigned_to
        and vm.is_active
    ) then
      raise exception 'Assigned user must be an active member of the same village';
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('approved', 'rejected', 'needs_revision') then
      if not app_private.is_platform_admin()
        and not app_private.has_role(new.village_id, array['village_head','village_secretary']) then
        raise exception 'Only village head or secretary can decide a request';
      end if;
    elsif new.status in ('in_review', 'completed') then
      if not app_private.is_platform_admin()
        and not app_private.has_role(new.village_id, array['village_admin','village_secretary','operator']) then
        raise exception 'Role cannot process this request';
      end if;
    else
      raise exception 'Unsupported service request transition';
    end if;

    if new.status in ('approved', 'rejected', 'needs_revision') then
      insert into public.service_approvals(request_id, actor_id, decision, note)
      values (new.id, actor_id, new.status, new.decision_note);
    end if;
  end if;

  return new;
end;
$$;
revoke all on function public.guard_service_request_update() from public, anon, authenticated;

drop trigger if exists service_requests_guard_update on public.service_requests;
create trigger service_requests_guard_update before update on public.service_requests
for each row execute function public.guard_service_request_update();

-- Audit trail records identifiers and operation metadata only; never copy PII/NIK
-- or full row contents into the audit table.
create or replace function public.write_village_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb;
  target_village_id uuid;
  target_id text;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
  else
    row_data := to_jsonb(new);
  end if;

  if tg_table_name = 'villages' then
    target_village_id := nullif(row_data ->> 'id', '')::uuid;
  else
    target_village_id := nullif(row_data ->> 'village_id', '')::uuid;
  end if;
  target_id := row_data ->> 'id';

  insert into public.audit_logs (
    village_id, actor_user_id, action, resource_type, resource_id, metadata
  ) values (
    target_village_id,
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    target_id,
    jsonb_build_object('source', 'database_trigger')
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.write_village_audit_log() from public, anon, authenticated;

drop trigger if exists villages_audit_log on public.villages;
create trigger villages_audit_log after insert or update or delete on public.villages
for each row execute function public.write_village_audit_log();

drop trigger if exists memberships_audit_log on public.village_memberships;
create trigger memberships_audit_log after insert or update or delete on public.village_memberships
for each row execute function public.write_village_audit_log();

drop trigger if exists residents_audit_log on public.residents;
create trigger residents_audit_log after insert or update or delete on public.residents
for each row execute function public.write_village_audit_log();

drop trigger if exists requests_audit_log on public.service_requests;
create trigger requests_audit_log after insert or update or delete on public.service_requests
for each row execute function public.write_village_audit_log();

drop trigger if exists complaints_audit_log on public.complaints;
create trigger complaints_audit_log after insert or update or delete on public.complaints
for each row execute function public.write_village_audit_log();

drop trigger if exists announcements_audit_log on public.announcements;
create trigger announcements_audit_log after insert or update or delete on public.announcements
for each row execute function public.write_village_audit_log();

drop trigger if exists documents_audit_log on public.documents;
create trigger documents_audit_log after insert or update or delete on public.documents
for each row execute function public.write_village_audit_log();

create index if not exists residents_village_territory_idx
  on public.residents(village_id, territory_id);
create index if not exists service_approvals_request_created_idx
  on public.service_approvals(request_id, created_at desc);
create index if not exists documents_village_created_idx
  on public.documents(village_id, created_at desc);

-- Keep signup profile creation inside the trusted auth.users trigger.
-- The registration endpoint does not perform an INSERT/UPSERT with the public key.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        phone = coalesce(excluded.phone, public.profiles.phone);
  return new;
end;
$$;

-- The auth.users profile trigger is intentionally callable only as a trigger.
revoke all on function public.handle_new_user_profile() from public, anon, authenticated;
