-- Production follow-up: remove the Supabase helper RPC exposure, reduce duplicate
-- permissive policies, cache auth.uid() per statement, and index foreign keys.

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$$;

-- One SELECT policy per table/action; writes remain role-scoped.
drop policy if exists villages_manage_platform_admin on public.villages;
drop policy if exists villages_select_member_or_platform_admin on public.villages;
create policy villages_select_scoped on public.villages
for select to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.is_village_member(id)));
create policy villages_insert_platform_admin on public.villages
for insert to authenticated with check ((select app_private.is_platform_admin()));
create policy villages_update_platform_admin on public.villages
for update to authenticated using ((select app_private.is_platform_admin()))
with check ((select app_private.is_platform_admin()));
create policy villages_delete_platform_admin on public.villages
for delete to authenticated using ((select app_private.is_platform_admin()));

drop policy if exists memberships_manage_platform_admin on public.village_memberships;
drop policy if exists memberships_manage_village_admin_limited on public.village_memberships;
create policy memberships_insert_admin on public.village_memberships
for insert to authenticated
with check (
  (select app_private.is_platform_admin())
  or (
    (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
    and user_id <> (select auth.uid())
    and role = any(array['operator','hamlet_head','rt_rw','citizen']::public.village_role[])
  )
);
create policy memberships_update_admin on public.village_memberships
for update to authenticated
using (
  (select app_private.is_platform_admin())
  or (
    (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
    and user_id <> (select auth.uid())
    and role = any(array['operator','hamlet_head','rt_rw','citizen']::public.village_role[])
  )
)
with check (
  (select app_private.is_platform_admin())
  or (
    (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
    and user_id <> (select auth.uid())
    and role = any(array['operator','hamlet_head','rt_rw','citizen']::public.village_role[])
  )
);
create policy memberships_delete_admin on public.village_memberships
for delete to authenticated
using (
  (select app_private.is_platform_admin())
  or (
    (select app_private.has_village_role(village_id, array['village_admin']::public.village_role[]))
    and user_id <> (select auth.uid())
    and role = any(array['operator','hamlet_head','rt_rw','citizen']::public.village_role[])
  )
);

drop policy if exists territory_admin_write on public.territorial_units;
drop policy if exists territory_read_scoped on public.territorial_units;
create policy territory_select_scoped on public.territorial_units
for select to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.is_village_member(village_id)));
create policy territory_insert_admin on public.territorial_units
for insert to authenticated
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin'])));
create policy territory_update_admin on public.territorial_units
for update to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin'])))
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin'])));
create policy territory_delete_admin on public.territorial_units
for delete to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin'])));

drop policy if exists residents_write_staff on public.residents;
drop policy if exists residents_read_scope on public.residents;
create policy residents_select_scope on public.residents
for select to authenticated
using (
  (select app_private.is_platform_admin())
  or (select app_private.has_role(village_id, array['village_admin','village_head','village_secretary','operator']))
  or (
    (select app_private.has_role(village_id, array['hamlet_head','rt_rw']))
    and (select app_private.in_territory(territory_id))
  )
  or user_id = (select auth.uid())
);
create policy residents_insert_staff on public.residents
for insert to authenticated
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','operator'])));
create policy residents_update_staff on public.residents
for update to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','operator'])))
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','operator'])));

drop policy if exists announcements_manage on public.announcements;
drop policy if exists announcements_read_published on public.announcements;
create policy announcements_select_scoped on public.announcements
for select to authenticated
using (
  ((status = 'published') and (select app_private.is_village_member(village_id)))
  or (select app_private.is_platform_admin())
  or (select app_private.has_role(village_id, array['village_admin','village_secretary']))
);
create policy announcements_insert_staff on public.announcements
for insert to authenticated
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','village_secretary'])));
create policy announcements_update_staff on public.announcements
for update to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','village_secretary'])))
with check ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','village_secretary'])));
create policy announcements_delete_staff on public.announcements
for delete to authenticated
using ((select app_private.is_platform_admin()) or (select app_private.has_role(village_id, array['village_admin','village_secretary'])));

drop policy if exists complaints_create_member on public.complaints;
create policy complaints_create_member on public.complaints
for insert to authenticated
with check (reporter_id = (select auth.uid()) and (select app_private.is_village_member(village_id)));
drop policy if exists complaints_read_scope on public.complaints;
create policy complaints_read_scope on public.complaints
for select to authenticated
using (
  (select app_private.is_platform_admin())
  or (select app_private.has_role(village_id, array['village_admin','village_head','village_secretary']))
  or (
    (select app_private.has_role(village_id, array['hamlet_head','rt_rw']))
    and (select app_private.in_territory(territory_id))
  )
  or reporter_id = (select auth.uid())
);

drop policy if exists requests_create_member on public.service_requests;
create policy requests_create_member on public.service_requests
for insert to authenticated
with check (applicant_id = (select auth.uid()) and (select app_private.is_village_member(village_id)));
drop policy if exists requests_read_scope on public.service_requests;
create policy requests_read_scope on public.service_requests
for select to authenticated
using (
  (select app_private.is_platform_admin())
  or (select app_private.has_role(village_id, array['village_admin','village_head','village_secretary','operator']))
  or (
    (select app_private.has_role(village_id, array['hamlet_head','rt_rw']))
    and (select app_private.in_territory(territory_id))
  )
  or applicant_id = (select auth.uid())
);

drop policy if exists documents_insert_staff on public.documents;
create policy documents_insert_staff on public.documents
for insert to authenticated
with check (
  uploaded_by = (select auth.uid())
  and (
    (select app_private.is_platform_admin())
    or (select app_private.has_role(village_id, array['village_admin','village_secretary','operator']))
  )
);

drop policy if exists approvals_insert_authorized on public.service_approvals;
create policy approvals_insert_authorized on public.service_approvals
for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and exists (
    select 1 from public.service_requests sr
    where sr.id = request_id
      and (
        (select app_private.is_platform_admin())
        or (select app_private.has_role(sr.village_id, array['village_head','village_secretary']))
      )
  )
);

-- Index all foreign-key columns that are not already covered by a leading index.
create index if not exists announcements_author_id_idx on public.announcements(author_id);
create index if not exists announcements_village_id_idx on public.announcements(village_id);
create index if not exists audit_logs_actor_user_id_idx on public.audit_logs(actor_user_id);
create index if not exists complaints_reporter_id_idx on public.complaints(reporter_id);
create index if not exists complaints_territory_id_idx on public.complaints(territory_id);
create index if not exists complaints_village_id_idx on public.complaints(village_id);
create index if not exists documents_uploaded_by_idx on public.documents(uploaded_by);
create index if not exists residents_territory_id_idx on public.residents(territory_id);
create index if not exists residents_user_id_idx on public.residents(user_id);
create index if not exists service_approvals_actor_id_idx on public.service_approvals(actor_id);
create index if not exists service_requests_applicant_id_idx on public.service_requests(applicant_id);
create index if not exists service_requests_assigned_to_idx on public.service_requests(assigned_to);
create index if not exists service_requests_territory_id_idx on public.service_requests(territory_id);
create index if not exists territorial_units_parent_id_idx on public.territorial_units(parent_id);
create index if not exists village_memberships_territory_id_idx on public.village_memberships(territory_id);
