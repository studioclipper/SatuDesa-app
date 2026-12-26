begin;
select plan(43);

select has_table('public', 'villages', 'villages table exists');
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'village_memberships', 'village memberships table exists');
select has_table('public', 'residents', 'residents table exists');
select has_table('public', 'service_requests', 'service requests table exists');
select has_table('public', 'complaints', 'complaints table exists');
select has_table('public', 'announcements', 'announcements table exists');
select has_table('public', 'documents', 'documents table exists');
select has_table('public', 'service_approvals', 'service approvals table exists');
select has_table('public', 'audit_logs', 'audit logs table exists');
select has_table('public', 'territorial_units', 'territorial units table exists');
select has_table('public', 'role_permissions', 'role permissions table exists');
select has_table('public', 'platform_admins', 'platform admins table exists');

select ok((select relrowsecurity from pg_class where oid = 'public.villages'::regclass), 'villages has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'profiles has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.platform_admins'::regclass), 'platform admins has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.village_memberships'::regclass), 'memberships has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.territorial_units'::regclass), 'territorial units has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.residents'::regclass), 'residents has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.service_requests'::regclass), 'service requests has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.complaints'::regclass), 'complaints has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.announcements'::regclass), 'announcements has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.documents'::regclass), 'documents has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.service_approvals'::regclass), 'service approvals has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.role_permissions'::regclass), 'role permissions has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.audit_logs'::regclass), 'audit logs has RLS enabled');

select ok(not has_table_privilege('anon', 'public.villages', 'SELECT'), 'anonymous users cannot read village records');
select ok(not has_table_privilege('anon', 'public.service_requests', 'INSERT'), 'anonymous users cannot create requests');
select ok(has_table_privilege('authenticated', 'public.villages', 'SELECT'), 'authenticated users have the explicitly granted village read privilege');
select ok(not has_table_privilege('authenticated', 'public.service_approvals', 'INSERT'), 'approval history cannot be written directly by API users');
select ok(not has_column_privilege('authenticated', 'public.residents', 'nik_encrypted', 'SELECT'), 'encrypted resident NIK is not readable through authenticated Data API');
select ok(not has_function_privilege('anon', 'public.handle_new_user_profile()', 'EXECUTE'), 'auth profile trigger function is not an exposed RPC');
select ok(not has_function_privilege('authenticated', 'public.guard_service_request_update()', 'EXECUTE'), 'request guard trigger function is not an exposed RPC');
select ok(not exists (
  select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
    and d.defaclobjtype = 'r' and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
), 'new public tables do not inherit client API grants');
select ok(not exists (
  select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
    and d.defaclobjtype = 'S' and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
), 'new public sequences do not inherit client API grants');
select ok(not exists (
  select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and d.defaclobjtype = 'f' and a.grantee = 0
), 'new functions created by postgres do not inherit PUBLIC execute');
select ok(not exists (
  select 1 from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
  where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
    and d.defaclobjtype = 'f' and a.grantee in ('anon'::regrole, 'authenticated'::regrole)
), 'new public functions do not inherit anonymous or authenticated execute grants');

select ok(not coalesce(has_function_privilege('anon', to_regprocedure('public.rls_auto_enable()'), 'EXECUTE'), false), 'Supabase RLS event helper is not exposed to anonymous RPC calls');
select ok(not coalesce(has_function_privilege('authenticated', to_regprocedure('public.rls_auto_enable()'), 'EXECUTE'), false), 'Supabase RLS event helper is not exposed to authenticated RPC calls');
select is((
  select count(*)::int from (
    select tablename, cmd from pg_policies
    where schemaname = 'public' and roles = array['authenticated']::name[]
    group by tablename, cmd having count(*) > 1
  ) duplicate_policies
), 0, 'public tables have no duplicate permissive policies for authenticated users');

select has_column('public', 'profiles', 'nik_encrypted', 'profiles stores encrypted NIK');
select has_column('public', 'profiles', 'nik_lookup_hash', 'profiles stores keyed NIK lookup digest');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'nik_encrypted', 'SELECT')
  and not has_column_privilege('authenticated', 'public.profiles', 'nik_lookup_hash', 'SELECT'),
  'authenticated Data API cannot read encrypted NIK or lookup digest');

select * from finish();
rollback;
