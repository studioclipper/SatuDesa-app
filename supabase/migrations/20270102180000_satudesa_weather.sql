alter table public.villages
  add column if not exists bmkg_adm4 text;

alter table public.villages
  drop constraint if exists villages_bmkg_adm4_format;

alter table public.villages
  add constraint villages_bmkg_adm4_format
  check (bmkg_adm4 is null or bmkg_adm4 ~ '^[0-9]{13}$');

create index if not exists villages_bmkg_adm4_idx
  on public.villages (bmkg_adm4)
  where bmkg_adm4 is not null;
