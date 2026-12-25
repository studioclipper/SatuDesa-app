begin;
select plan(16);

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

select ok((select relrowsecurity from pg_class where oid = 'public.villages'::regclass), 'villages has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.residents'::regclass), 'residents has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.service_requests'::regclass), 'service requests has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.complaints'::regclass), 'complaints has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.announcements'::regclass), 'announcements has RLS enabled');
select ok(not has_column_privilege('authenticated', 'public.residents', 'nik_encrypted', 'SELECT'), 'encrypted NIK is not readable through authenticated Data API');

select * from finish();
rollback;
