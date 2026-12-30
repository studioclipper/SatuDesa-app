-- Operators may progress only their assigned disposition and may not alter
-- instructions, assignees, due dates, request links, or audit ownership.
create or replace function public.guard_disposition_operator_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app_private.has_role(old.village_id, array['operator']) then
    if old.assigned_to is distinct from (select auth.uid())
      or new.assigned_to is distinct from old.assigned_to
      or new.village_id is distinct from old.village_id
      or new.request_id is distinct from old.request_id
      or new.instruction is distinct from old.instruction
      or new.due_date is distinct from old.due_date
      or new.created_by is distinct from old.created_by
      or new.created_at is distinct from old.created_at then
      raise exception using errcode = '42501', message = 'Operator may update only disposition status';
    end if;

    if new.status not in ('in_progress', 'done')
      or (old.status not in ('pending', 'in_progress')) then
      raise exception using errcode = '42501', message = 'Invalid operator disposition transition';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_disposition_operator_update() from public, anon, authenticated;
drop trigger if exists request_dispositions_guard_operator_update on public.request_dispositions;
create trigger request_dispositions_guard_operator_update
before update on public.request_dispositions
for each row execute function public.guard_disposition_operator_update();
