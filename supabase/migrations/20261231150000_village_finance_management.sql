-- Village finance: tenant-scoped budgets and auditable income/expense transactions.
create table public.village_finance_budgets (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  fiscal_year integer not null check (fiscal_year between 2000 and 2200),
  code text not null,
  name text not null check (char_length(trim(name)) between 2 and 160),
  category text not null check (category in ('revenue','expenditure','financing')),
  budget_amount numeric(18,2) not null check (budget_amount >= 0),
  notes text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, village_id),
  unique (village_id, fiscal_year, code)
);
create table public.village_finance_transactions (
  id uuid primary key default gen_random_uuid(),
  village_id uuid not null references public.villages(id) on delete cascade,
  budget_id uuid references public.village_finance_budgets(id) on delete restrict,
  transaction_number text not null,
  transaction_type text not null check (transaction_type in ('income','expense')),
  category text not null check (char_length(trim(category)) between 2 and 100),
  description text not null check (char_length(trim(description)) between 3 and 500),
  amount numeric(18,2) not null check (amount > 0),
  occurred_on date not null,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  receipt_reference text,
  decision_note text,
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (village_id, transaction_number),
  constraint finance_transaction_budget_same_village foreign key (budget_id, village_id)
    references public.village_finance_budgets(id, village_id) deferrable initially immediate
);
create index village_finance_budgets_village_year_idx on public.village_finance_budgets(village_id,fiscal_year,category);
create index village_finance_transactions_village_date_idx on public.village_finance_transactions(village_id,occurred_on desc);
create index village_finance_transactions_village_status_idx on public.village_finance_transactions(village_id,status,created_at desc);
alter table public.village_finance_budgets enable row level security;
alter table public.village_finance_transactions enable row level security;
create policy finance_budgets_read on public.village_finance_budgets for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy finance_budgets_manage on public.village_finance_budgets for all to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary']));
create policy finance_transactions_read on public.village_finance_transactions for select to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head','village_secretary','operator']));
create policy finance_transactions_create on public.village_finance_transactions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_secretary','operator']))
  and (budget_id is null or exists(select 1 from public.village_finance_budgets b where b.id = village_finance_transactions.budget_id and b.village_id = village_finance_transactions.village_id))
);
create policy finance_transactions_decide on public.village_finance_transactions for update to authenticated
using (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head']))
with check (app_private.is_platform_admin() or app_private.has_role(village_id,array['village_admin','village_head']));
grant select, insert, update, delete on public.village_finance_budgets to authenticated;
grant select, insert on public.village_finance_transactions to authenticated;
grant update (status,decision_note,approved_by,approved_at,updated_at) on public.village_finance_transactions to authenticated;

create or replace function public.guard_village_finance_transaction_decision()
returns trigger language plpgsql security definer set search_path = '' as $finance$
begin
  if new.village_id is distinct from old.village_id
    or new.budget_id is distinct from old.budget_id
    or new.transaction_number is distinct from old.transaction_number
    or new.transaction_type is distinct from old.transaction_type
    or new.category is distinct from old.category
    or new.description is distinct from old.description
    or new.amount is distinct from old.amount
    or new.occurred_on is distinct from old.occurred_on
    or new.receipt_reference is distinct from old.receipt_reference
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at then
    raise exception 'Transaction details are immutable after submission';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'submitted' or new.status not in ('approved','rejected') then
      raise exception 'Unsupported finance transaction status transition';
    end if;
    if not app_private.is_platform_admin()
      and not app_private.has_role(new.village_id,array['village_admin','village_head']) then
      raise exception 'Role cannot decide this finance transaction';
    end if;
    if new.approved_by is distinct from (select auth.uid()) or new.approved_at is null then
      raise exception 'Finance decision must record the current actor and timestamp';
    end if;
  elsif new.decision_note is distinct from old.decision_note
    or new.approved_by is distinct from old.approved_by
    or new.approved_at is distinct from old.approved_at then
    raise exception 'Decision metadata can only change with a decision';
  end if;
  return new;
end;
$finance$;
revoke all on function public.guard_village_finance_transaction_decision() from public,anon,authenticated;
create trigger village_finance_transactions_guard_update before update on public.village_finance_transactions
for each row execute function public.guard_village_finance_transaction_decision();
create trigger village_finance_budgets_set_updated_at before update on public.village_finance_budgets
for each row execute function public.set_updated_at();
create trigger village_finance_transactions_set_updated_at before update on public.village_finance_transactions
for each row execute function public.set_updated_at();
create trigger village_finance_budgets_audit after insert or update or delete on public.village_finance_budgets
for each row execute function public.write_village_audit_log();
create trigger village_finance_transactions_audit after insert or update on public.village_finance_transactions
for each row execute function public.write_village_audit_log();
