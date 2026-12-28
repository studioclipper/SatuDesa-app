begin;
select plan(9);

insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('11000000-0000-4000-8000-000000000001','authenticated','authenticated','secretary-workflow@satudesa.test','',now(),'{}','{}',now(),now()),
 ('11000000-0000-4000-8000-000000000002','authenticated','authenticated','operator-workflow@satudesa.test','',now(),'{}','{}',now(),now()),
 ('11000000-0000-4000-8000-000000000003','authenticated','authenticated','rt-workflow@satudesa.test','',now(),'{}','{}',now(),now()),
 ('11000000-0000-4000-8000-000000000004','authenticated','authenticated','rt-other@satudesa.test','',now(),'{}','{}',now(),now()),
 ('11000000-0000-4000-8000-000000000005','authenticated','authenticated','admin-workflow@satudesa.test','',now(),'{}','{}',now(),now()),
 ('11000000-0000-4000-8000-000000000006','authenticated','authenticated','admin-other@satudesa.test','',now(),'{}','{}',now(),now());

insert into public.villages(id,code,name) values
 ('21000000-0000-4000-8000-000000000001','FLOW-A','Desa Workflow A'),
 ('21000000-0000-4000-8000-000000000002','FLOW-B','Desa Workflow B');

insert into public.territorial_units(id,village_id,unit_type,code,name) values
 ('31000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','dusun','D01','Dusun Satu'),
 ('31000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000001','dusun','D02','Dusun Dua');

insert into public.village_memberships(village_id,user_id,role,territory_id) values
 ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','village_secretary',null),
 ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002','operator',null),
 ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000003','rt_rw','31000000-0000-4000-8000-000000000001'),
 ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000004','rt_rw','31000000-0000-4000-8000-000000000002'),
 ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000005','village_admin',null),
 ('21000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000006','village_admin',null);

insert into public.service_requests(id,village_id,applicant_id,service_type,subject)
values ('51000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000003','surat','Permohonan disposisi uji');

set local role authenticated;
set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000001';
insert into public.village_correspondence(village_id,created_by,direction,register_number,subject)
values ('21000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','incoming','SM-001','Surat masuk uji');
insert into public.request_dispositions(village_id,request_id,assigned_to,instruction,created_by)
values ('21000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002','Tindak lanjuti permohonan uji','11000000-0000-4000-8000-000000000001');
select is((select count(*)::bigint from public.village_correspondence),1::bigint,'secretary can create and read correspondence');
select is((select count(*)::bigint from public.request_dispositions),1::bigint,'secretary can create and read dispositions');
insert into public.request_dispositions(village_id,request_id,assigned_to,instruction,created_by)
values ('21000000-0000-4000-8000-000000000001','51000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001','Tinjau administrasi','11000000-0000-4000-8000-000000000001');

set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000002';
select is((select count(*)::bigint from public.request_dispositions),1::bigint,'operator sees only their assigned disposition');
select throws_ok($$update public.request_dispositions set instruction='Ubah instruksi tanpa izin' where assigned_to='11000000-0000-4000-8000-000000000002'$$,'42501',null,'operator cannot edit disposition instruction');
update public.request_dispositions set status='done' where id=(select id from public.request_dispositions limit 1);
select is((select count(*)::bigint from public.request_dispositions where status='done'),1::bigint,'assigned operator can complete own disposition');

set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000003';
insert into public.territory_reports(village_id,territory_id,created_by,title,category,description)
values ('21000000-0000-4000-8000-000000000001','31000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000003','Laporan kebersihan','lingkungan','Kondisi saluran air perlu penanganan segera.');
select is((select count(*)::bigint from public.territory_reports),1::bigint,'RT/RW can create and read own scoped territory report');

set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000004';
select is((select count(*)::bigint from public.territory_reports),0::bigint,'another territory cannot read scoped territory report');

set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000005';
select is((select count(*)::bigint from public.territory_reports),1::bigint,'village admin can review village territory reports');

set local request.jwt.claim.sub = '11000000-0000-4000-8000-000000000006';
select is((select count(*)::bigint from public.village_correspondence),0::bigint,'another village cannot read correspondence');

select * from finish();
rollback;
