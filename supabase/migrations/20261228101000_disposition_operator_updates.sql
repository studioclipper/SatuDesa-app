-- Allow assigned operators to update only their own disposition status.
drop policy if exists dispositions_update_assigned_operator on public.request_dispositions;
create policy dispositions_update_assigned_operator on public.request_dispositions
for update to authenticated
using (
  assigned_to = (select auth.uid())
  and app_private.has_role(village_id,array['operator'])
)
with check (
  assigned_to = (select auth.uid())
  and app_private.has_role(village_id,array['operator'])
);
grant update (status, updated_at) on public.request_dispositions to authenticated;
