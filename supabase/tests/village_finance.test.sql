begin;
select plan(10);
select has_table('public','village_finance_budgets','village finance budgets table exists');
select has_table('public','village_finance_transactions','village finance transactions table exists');
select ok((select relrowsecurity from pg_class where oid='public.village_finance_budgets'::regclass),'budget table enforces RLS');
select ok((select relrowsecurity from pg_class where oid='public.village_finance_transactions'::regclass),'transaction table enforces RLS');

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
('76000000-0000-4000-8000-000000000001','authenticated','authenticated','finance-admin-a@satudesa.test','',now(),'{}','{}',now(),now()),
('76000000-0000-4000-8000-000000000002','authenticated','authenticated','finance-head-a@satudesa.test','',now(),'{}','{}',now(),now()),
('76000000-0000-4000-8000-000000000003','authenticated','authenticated','finance-admin-b@satudesa.test','',now(),'{}','{}',now(),now()),
('76000000-0000-4000-8000-000000000004','authenticated','authenticated','finance-citizen-a@satudesa.test','',now(),'{}','{}',now(),now());
insert into public.villages(id,code,name) values
('77000000-0000-4000-8000-000000000001','FIN-A','Desa Keuangan A'),
('77000000-0000-4000-8000-000000000002','FIN-B','Desa Keuangan B');
insert into public.village_memberships(village_id,user_id,role) values
('77000000-0000-4000-8000-000000000001','76000000-0000-4000-8000-000000000001','village_admin'),
('77000000-0000-4000-8000-000000000001','76000000-0000-4000-8000-000000000002','village_head'),
('77000000-0000-4000-8000-000000000002','76000000-0000-4000-8000-000000000003','village_admin'),
('77000000-0000-4000-8000-000000000001','76000000-0000-4000-8000-000000000004','citizen');

set local role authenticated;
set local request.jwt.claim.sub='76000000-0000-4000-8000-000000000001';
insert into public.village_finance_budgets(village_id,fiscal_year,code,name,category,budget_amount,created_by)
values('77000000-0000-4000-8000-000000000001',2026,'5.1','Belanja Infrastruktur','expenditure',100000000,'76000000-0000-4000-8000-000000000001');
insert into public.village_finance_transactions(village_id,budget_id,transaction_number,transaction_type,category,description,amount,occurred_on,created_by)
select '77000000-0000-4000-8000-000000000001',id,'TRX-FIN-001','expense','Infrastruktur','Pembelian material',2500000,'2026-12-31','76000000-0000-4000-8000-000000000001'
from public.village_finance_budgets where code='5.1';
select is((select count(*)::bigint from public.village_finance_transactions),1::bigint,'village admin can create scoped budget and transaction');

set local request.jwt.claim.sub='76000000-0000-4000-8000-000000000003';
select is((select count(*)::bigint from public.village_finance_transactions),0::bigint,'another village cannot read finance transactions');
set local request.jwt.claim.sub='76000000-0000-4000-8000-000000000004';
select is((select count(*)::bigint from public.village_finance_transactions),0::bigint,'citizens cannot read private finance transactions');

set local request.jwt.claim.sub='76000000-0000-4000-8000-000000000003';
select throws_ok($$insert into public.village_finance_budgets(village_id,fiscal_year,code,name,category,budget_amount,created_by)
values('77000000-0000-4000-8000-000000000001',2026,'CROSS','Tidak boleh','expenditure',100,'76000000-0000-4000-8000-000000000003')$$,'42501',null,'another village cannot create a budget');

set local request.jwt.claim.sub='76000000-0000-4000-8000-000000000002';
update public.village_finance_transactions set status='approved',approved_by='76000000-0000-4000-8000-000000000002',approved_at=now()
where transaction_number='TRX-FIN-001';
select is((select status from public.village_finance_transactions where transaction_number='TRX-FIN-001'),'approved','village head can approve a submitted transaction');
select throws_ok($$update public.village_finance_transactions set amount=1 where transaction_number='TRX-FIN-001'$$,'42501',null,'approved transaction amount cannot be edited');
select * from finish();
rollback;
