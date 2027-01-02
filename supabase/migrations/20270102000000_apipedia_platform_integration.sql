create table if not exists public.platform_api_integrations (
  id text primary key check (id = 'apipedia'),
  token_ciphertext text not null,
  token_iv text not null,
  token_tag text not null,
  enabled_services jsonb not null default '{}'::jsonb,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.platform_api_integrations enable row level security;

-- Authenticated application users may read only the encrypted payload so server
-- routes can proxy requests. The encryption key never leaves the server.
drop policy if exists "Authenticated users read encrypted API settings" on public.platform_api_integrations;
create policy "Authenticated users read encrypted API settings"
  on public.platform_api_integrations for select
  to authenticated using (true);

drop policy if exists "Platform admins manage API settings" on public.platform_api_integrations;
create policy "Platform admins manage API settings"
  on public.platform_api_integrations for all
  to authenticated
  using (exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid()))
  with check (exists (select 1 from public.platform_admins pa where pa.user_id = auth.uid()));

create index if not exists platform_api_integrations_updated_at_idx
  on public.platform_api_integrations (updated_at desc);
