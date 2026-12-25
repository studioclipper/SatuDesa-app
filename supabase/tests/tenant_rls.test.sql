begin;
select plan(11);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
 ('10000000-0000-4000-8000-000000000001','authenticated','authenticated','admin-a@satudesa.test','',now(),'{}','{"full_name":"Admin Desa A"}',now(),now()),
 ('10000000-0000-4000-8000-000000000002','authenticated','authenticated','admin-b@satudesa.test','',now(),'{}','{"full_name":"Admin Desa B"}',now(),now()),
 ('10000000-0000-4000-8000-000000000003','authenticated','authenticated','rt-a@satudesa.test','',now(),'{}','{"full_name":"Ketua RT A"}',now(),now()),
 ('10000000-0000-4000-8000-000000000004','authenticated','authenticated','citizen-a@satudesa.test','',now(),'{}','{"full_name":"Warga A"}',now(),now()),
 ('10000000-0000-4000-8000-000000000005','authenticated','authenticated','head-a@satudesa.test','',now(),'{}','{"full_name":"Kepala Desa A"}',now(),now());

insert into public.villages (id, code, name)
values
 ('20000000-0000-4000-8000-000000000001','TEST-A','Desa Uji A'),
 ('20000000-0000-4000-8000-000000000002','TEST-B','Desa Uji B');

insert into public.territorial_units (id, village_id, unit_type, code, name)
values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','rt','001','RT 001'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','rt','002','RT 002'),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','rt','001','RT 001');

insert into public.village_memberships (village_id,user_id,role,territory_id)
values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','village_admin',null),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','village_admin',null),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','rt_rw','30000000-0000-4000-8000-000000000001'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','citizen',null),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','village_head',null);

insert into public.residents (id,village_id,territory_id,user_id,nik_masked,full_name)
values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','********0001','Warga RT 001'),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002',null,'********0002','Warga RT 002'),
 ('40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003',null,'********0003','Warga Desa B');

insert into public.service_requests (id,village_id,applicant_id,service_type,subject)
values
 ('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','surat','Permohonan warga A'),
 ('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','surat','Permohonan admin A'),
 ('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','surat','Permohonan desa B');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select is((select count(*)::bigint from public.residents), 2::bigint, 'village admin sees residents in own village');
select is((select count(*)::bigint from public.residents where village_id='20000000-0000-4000-8000-000000000002'), 0::bigint, 'village admin cannot see another village residents');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select is((select count(*)::bigint from public.residents), 1::bigint, 'RT/RW sees residents in assigned territory only');
select is((select count(*)::bigint from public.residents where territory_id='30000000-0000-4000-8000-000000000002'), 0::bigint, 'RT/RW cannot see another territory');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000004';
select is((select count(*)::bigint from public.residents), 1::bigint, 'citizen sees own resident record only');
select is((select count(*)::bigint from public.service_requests), 1::bigint, 'citizen sees own service requests only');
select is((select count(*)::bigint from public.service_requests where applicant_id='10000000-0000-4000-8000-000000000001'), 0::bigint, 'citizen cannot see another applicant request');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select is((select count(*)::bigint from public.residents), 1::bigint, 'second village admin sees only their village residents');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000005';
update public.service_requests set status='approved', decision_note='Approved by village head'
where id='50000000-0000-4000-8000-000000000001';
select is((select count(*)::bigint from public.service_approvals where request_id='50000000-0000-4000-8000-000000000001'), 1::bigint, 'approval record is created atomically by the database trigger');

select * from finish();
rollback;
