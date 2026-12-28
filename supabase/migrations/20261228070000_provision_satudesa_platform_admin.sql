-- Provision the designated SatuDesa platform owner as a platform administrator.
-- This is intentionally restricted to one exact, verified email address.
create or replace function app_private.sync_designated_platform_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'satudesa.app@gmail.com' then
    insert into public.platform_admins(user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  elsif tg_op = 'UPDATE'
    and lower(coalesce(old.email, '')) = 'satudesa.app@gmail.com' then
    delete from public.platform_admins
    where user_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function app_private.sync_designated_platform_admin() from public, anon, authenticated;

drop trigger if exists sync_designated_platform_admin on auth.users;
create trigger sync_designated_platform_admin
after insert or update of email on auth.users
for each row
execute function app_private.sync_designated_platform_admin();

-- Backfill the account if it already exists. If it does not exist yet,
-- the auth.users trigger provisions it automatically at account creation.
insert into public.platform_admins(user_id)
select id
from auth.users
where lower(email) = 'satudesa.app@gmail.com'
on conflict (user_id) do nothing;
