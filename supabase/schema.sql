-- Datenbank für pocket. Mehrfach ausführbar, löscht keine Daten.
-- Eine Zeile je Übung, Übeeintrag oder Einstellung.
create sequence if not exists public.daten_stand;

create table if not exists public.daten (
  user_id   uuid   not null default auth.uid() references auth.users on delete cascade,
  art       text   not null check (art in ('uebung', 'eintrag', 'einstellungen')),
  id        text   not null check (length(id) between 1 and 80),
  inhalt    jsonb  not null check (pg_column_size(inhalt) < 20000),
  geaendert bigint not null,
  stand     bigint not null,
  primary key (user_id, art, id)
);
create index if not exists daten_stand_idx on public.daten (user_id, stand);

alter table public.daten enable row level security;
drop policy if exists "nur eigene Daten" on public.daten;
create policy "nur eigene Daten" on public.daten for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.daten from anon, authenticated;
grant select, insert, update on public.daten to authenticated;
revoke all on sequence public.daten_stand from anon, authenticated;
grant usage on sequence public.daten_stand to authenticated;

-- Nimmt Änderungen an und liefert alles, was seit "seit" neu ist, in einem Schritt.
-- Ältere Änderungen überschreiben nie neuere.
create or replace function public.abgleich(aenderungen jsonb, seit bigint)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  ich uuid := auth.uid();
  neu jsonb;
begin
  if ich is null then raise exception 'nicht angemeldet'; end if;
  -- Ein Abgleich pro Account nach dem anderen, sonst könnte ein Gerät eine Änderung verpassen.
  perform pg_advisory_xact_lock(hashtextextended(ich::text, 0));

  insert into public.daten as d (user_id, art, id, inhalt, geaendert, stand)
  select ich, a->>'art', a->>'id', a->'inhalt', (a->>'geaendert')::bigint, nextval('public.daten_stand')
  from jsonb_array_elements(aenderungen) a
  on conflict (user_id, art, id) do update
    set inhalt = excluded.inhalt, geaendert = excluded.geaendert, stand = excluded.stand
    where excluded.geaendert > d.geaendert;

  if (select count(*) from public.daten where user_id = ich) > 50000 then raise exception 'zu viele Daten'; end if;

  select jsonb_build_object(
    'stand', coalesce(max(stand), seit),
    'zeilen', coalesce(jsonb_agg(jsonb_build_object('art', art, 'id', id, 'inhalt', inhalt, 'geaendert', geaendert)), '[]'::jsonb))
  into neu from public.daten where user_id = ich and stand > seit;
  return neu;
end $$;
revoke all on function public.abgleich(jsonb, bigint) from public, anon;
grant execute on function public.abgleich(jsonb, bigint) to authenticated;

-- Lebenszeichen: Kostenlose Projekte pausieren ohne Nutzung. Gibt nichts preis.
create or replace function public.wach() returns int language sql security invoker set search_path = '' as 'select 1';
revoke all on function public.wach() from public;
grant execute on function public.wach() to anon, authenticated;

-- Dateispeicher: privat, höchstens 20 MB pro Datei, nur Bilder und PDF.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dateien', 'dateien', false, 20971520, array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Jeder Account hat einen eigenen Ordner, benannt nach seiner ID, mit höchstens 100 Dateien.
create or replace function public.dateien_anzahl() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where bucket_id = 'dateien' and split_part(name, '/', 1) = auth.uid()::text
$$;
revoke all on function public.dateien_anzahl() from public, anon;
grant execute on function public.dateien_anzahl() to authenticated;

drop policy if exists "eigene Dateien lesen" on storage.objects;
create policy "eigene Dateien lesen" on storage.objects for select to authenticated
  using (bucket_id = 'dateien' and split_part(name, '/', 1) = (select auth.uid())::text);
drop policy if exists "eigene Dateien anlegen" on storage.objects;
create policy "eigene Dateien anlegen" on storage.objects for insert to authenticated
  with check (bucket_id = 'dateien' and split_part(name, '/', 1) = (select auth.uid())::text and (select public.dateien_anzahl()) < 100);
drop policy if exists "eigene Dateien loeschen" on storage.objects;
create policy "eigene Dateien loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'dateien' and split_part(name, '/', 1) = (select auth.uid())::text);
