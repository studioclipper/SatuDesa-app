-- Store NIK as authenticated ciphertext plus a keyed lookup digest.
-- The digest is not reversible and is never exposed to authenticated clients.
alter table public.profiles
  add column if not exists address text,
  add column if not exists nik_encrypted text,
  add column if not exists nik_lookup_hash text;

create unique index if not exists profiles_nik_lookup_hash_uidx
  on public.profiles(nik_lookup_hash)
  where nik_lookup_hash is not null;

-- Restrict profile Data API access to non-sensitive columns. The auth trigger
-- and server-side service-role workflow remain able to write protected fields.
revoke all on public.profiles from anon, authenticated;
grant select (id, full_name, phone, avatar_url, address, created_at, updated_at)
  on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, address)
  on public.profiles to authenticated;

comment on column public.profiles.nik_encrypted is
  'AES-256-GCM ciphertext. Never expose through the Data API.';
comment on column public.profiles.nik_lookup_hash is
  'HMAC-SHA256 keyed NIK lookup digest. Never expose through the Data API.';
