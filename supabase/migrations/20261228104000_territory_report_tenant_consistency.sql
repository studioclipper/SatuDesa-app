-- Ensure a territory report cannot pair a village with another village's territory.
-- The composite FK makes tenant/territory consistency a database invariant.
create unique index if not exists territorial_units_village_id_id_uidx
  on public.territorial_units(village_id, id);

alter table public.territory_reports
  drop constraint if exists territory_reports_village_territory_fkey;

alter table public.territory_reports
  add constraint territory_reports_village_territory_fkey
  foreign key (village_id, territory_id)
  references public.territorial_units(village_id, id)
  on delete restrict;
