-- Restrict operator visibility to dispositions explicitly assigned to the current user.
-- Village administrators, heads, secretaries and platform admins retain their existing visibility.
drop policy if exists dispositions_read_staff on public.request_dispositions;
create policy dispositions_read_staff on public.request_dispositions
for select to authenticated using (
  app_private.is_platform_admin()
  or app_private.has_role(village_id,array['village_admin','village_head','village_secretary'])
  or (
    assigned_to = (select auth.uid())
    and app_private.has_role(village_id,array['operator'])
  )
);
