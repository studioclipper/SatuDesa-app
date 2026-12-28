-- Additional least-privilege grants for role-scoped maintenance APIs.
grant delete on public.residents to authenticated;
grant select, insert, update, delete on public.village_correspondence to authenticated;
grant select, insert, update, delete on public.request_dispositions to authenticated;
