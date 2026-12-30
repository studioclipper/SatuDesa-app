begin;
select plan(16);

select has_table('public', 'village_service_catalog', 'service catalogue table exists');
select has_table('public', 'user_notifications', 'user notifications table exists');
select has_column('public', 'residents', 'nik_hash', 'resident NIK lookup hash exists');
select ok((select relrowsecurity from pg_class where oid='public.village_service_catalog'::regclass), 'service catalogue has RLS enabled');
select ok((select relrowsecurity from pg_class where oid='public.user_notifications'::regclass), 'notifications have RLS enabled');

insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('71000000-0000-4000-8000-000000000001','authenticated','authenticated','catalog-admin-a@satudesa.test','',now(),'{}','{}',now(),now()),
 ('71000000-0000-4000-8000-000000000002','authenticated','authenticated','catalog-citizen-a@satudesa.test','',now(),'{}','{}',now(),now()),
 ('71000000-0000-4000-8000-000000000003','authenticated','authenticated','catalog-admin-b@satudesa.test','',now(),'{}','{}',now(),now());

insert into public.villages(id,code,name) values
 ('72000000-0000-4000-8000-000000000001','CAT-A','Desa Katalog A'),
 ('72000000-0000-4000-8000-000000000002','CAT-B','Desa Katalog B');

insert into public.village_memberships(village_id,user_id,role,territory_id) values
 ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','village_admin',null),
 ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002','citizen',null),
 ('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000003','village_admin',null);

insert into public.user_notifications(village_id,recipient_id,title,message)
values
 ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002','Notifikasi warga A','Pesan untuk warga A'),
 ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','Notifikasi admin A','Pesan untuk admin A');

set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
insert into public.village_service_catalog(village_id,code,name,is_active)
values
 ('72000000-0000-4000-8000-000000000001','SURAT-AKTIF','Surat keterangan aktif',true),
 ('72000000-0000-4000-8000-000000000001','SURAT-NONAKTIF','Layanan nonaktif',false);
select is((select count(*)::bigint from public.village_service_catalog),2::bigint,'village admin can manage own village catalogue');

set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000002';
select is((select count(*)::bigint from public.village_service_catalog),1::bigint,'citizen sees only active catalogue entries');
select is((select count(*)::bigint from public.user_notifications),1::bigint,'user sees only their own notifications');
update public.user_notifications set is_read=true where title='Notifikasi warga A';
select ok((select is_read from public.user_notifications where title='Notifikasi warga A'),'recipient can mark own notification as read');
select throws_ok($$update public.user_notifications set title='Tampered' where title='Notifikasi warga A'$$,'42501',null,'recipient cannot edit notification content');

set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000003';
select is((select count(*)::bigint from public.village_service_catalog),0::bigint,'other village admin cannot read another village catalogue');
select throws_ok($$insert into public.village_service_catalog(village_id,code,name)
values ('72000000-0000-4000-8000-000000000001','CROSS-VILLAGE','Tidak boleh lintas desa')$$,
'42501',null,'other village admin cannot write to another village catalogue');

reset role;
insert into public.service_requests(id,village_id,applicant_id,service_type,subject)
values ('74000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000001',
'71000000-0000-4000-8000-000000000002','surat','Permohonan uji notifikasi');
insert into public.complaints(id,village_id,reporter_id,subject,description,category)
values ('75000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000001',
'71000000-0000-4000-8000-000000000002','Pengaduan uji notifikasi','Deskripsi uji','lingkungan');

set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
update public.service_requests set status='in_review' where id='74000000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::bigint from public.user_notifications
  where recipient_id='71000000-0000-4000-8000-000000000002' and resource_type='service_request'
    and resource_id='74000000-0000-4000-8000-000000000001'),1::bigint,
  'service request status change creates one notification for applicant');
set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
update public.complaints set status='resolved' where id='75000000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::bigint from public.user_notifications
  where recipient_id='71000000-0000-4000-8000-000000000002' and resource_type='complaint'
    and resource_id='75000000-0000-4000-8000-000000000001'),1::bigint,
  'complaint status change creates one notification for reporter');
set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
update public.service_requests set status='in_review' where id='74000000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::bigint from public.user_notifications
  where recipient_id='71000000-0000-4000-8000-000000000002' and resource_type='service_request'
    and resource_id='74000000-0000-4000-8000-000000000001'),1::bigint,
  'unchanged service request status does not create duplicate notification');

insert into public.residents(village_id,nik_masked,full_name,nik_hash)
values ('72000000-0000-4000-8000-000000000001','********1234','Warga Hash Satu','test-hmac-duplicate');
select throws_ok($$insert into public.residents(village_id,nik_masked,full_name,nik_hash)
values ('72000000-0000-4000-8000-000000000001','********1234','Warga Hash Duplikat','test-hmac-duplicate')$$,'23505',null,'duplicate NIK hash is rejected within the same village');

select * from finish();
rollback;
