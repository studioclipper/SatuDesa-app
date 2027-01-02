create or replace function public.create_initial_service_tracking_event()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.service_tracking_events(village_id,request_id,event_type,title,description,visible_to_citizen,actor_id)
  values(new.village_id,new.id,'submitted','Permohonan diterima','Permohonan Anda telah tercatat dan menunggu pemeriksaan petugas.',true,new.applicant_id);
  return new;
end;
$$;
drop trigger if exists service_request_initial_tracking on public.service_requests;
create trigger service_request_initial_tracking after insert on public.service_requests
for each row execute function public.create_initial_service_tracking_event();
