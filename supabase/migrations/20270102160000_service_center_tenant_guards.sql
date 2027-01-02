-- Defense in depth: enforce same-village request/document relationships even
-- when a caller bypasses the application API and uses the authenticated Data API.
create or replace function public.enforce_service_center_tenant_consistency()
returns trigger language plpgsql security definer set search_path=public as $$
declare
  request_village uuid;
  request_applicant uuid;
  document_village uuid;
  row_applicant uuid;
begin
  if new.request_id is not null then
    select village_id,applicant_id into request_village,request_applicant
    from public.service_requests where id=new.request_id;
    if request_village is null or request_village<>new.village_id then
      raise exception 'Service request must belong to the same village.';
    end if;
  end if;

  if tg_table_name in ('service_pickup_schedules','service_delivery_tasks','service_payments') then
    row_applicant := (to_jsonb(new)->>'applicant_id')::uuid;
    if row_applicant is distinct from request_applicant then
      raise exception 'Applicant must match the service request owner.';
    end if;
  elsif tg_table_name='service_satisfaction_surveys' then
    row_applicant := (to_jsonb(new)->>'respondent_id')::uuid;
    if row_applicant is distinct from request_applicant then
      raise exception 'Survey respondent must match the service request owner.';
    end if;
  elsif tg_table_name='service_digital_deliveries' then
    row_applicant := (to_jsonb(new)->>'recipient_id')::uuid;
    if row_applicant is distinct from request_applicant then
      raise exception 'Digital delivery recipient must match the service request owner.';
    end if;
    select village_id into document_village from public.documents where id=new.document_id;
    if document_village is null or document_village<>new.village_id then
      raise exception 'Document must belong to the same village.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_service_center_tenant_consistency() from public,anon,authenticated;
do $$
declare t text;
begin
  foreach t in array array[
    'service_tracking_events','service_document_verifications','service_pickup_schedules',
    'service_delivery_tasks','service_payments','service_electronic_signatures',
    'service_satisfaction_surveys','service_findings','service_digital_deliveries'
  ] loop
    execute format('drop trigger if exists %I on public.%I','service_center_tenant_guard_'||t,t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.enforce_service_center_tenant_consistency()','service_center_tenant_guard_'||t,t);
  end loop;
end $$;
