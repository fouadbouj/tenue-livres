-- Preuves de consultation : chaque fois que le client ouvre ce que le cabinet lui envoie (contrat, facture, document publié,
-- fichier du cabinet), la date, l'heure, l'utilisateur et le moyen (portail ou lien du courriel) sont notés.
-- Lecture réservée au cabinet. À exécuter une fois dans l'éditeur SQL de Supabase (sans danger si relancé).

create table if not exists public.cc_consultations (
  id         bigserial primary key,
  client_id  uuid not null references public.cc_clients(id) on delete cascade,
  objet      text not null check (objet in ('contrat','facture','publication','document')),
  objet_id   uuid,
  ref        text,                -- chemin du fichier pour un document
  titre      text,
  via        text not null default 'portail',   -- portail | lien (courriel)
  user_id    uuid,
  courriel   text,
  le         timestamptz not null default now()
);
create index if not exists cc_consultations_client on public.cc_consultations (client_id, le desc);
create index if not exists cc_consultations_objet on public.cc_consultations (objet, objet_id);
alter table public.cc_consultations enable row level security;
drop policy if exists cc_consult_cabinet on public.cc_consultations;
create policy cc_consult_cabinet on public.cc_consultations for select using (public.tl_est_membre());

-- Appelée par le portail quand le client ouvre quelque chose. Vérifie que l'objet appartient bien à une entreprise du client.
-- Les visites des membres du cabinet ne sont pas notées; une même ouverture répétée dans la minute ne compte qu'une fois.
create or replace function public.pc_consulte(p_objet text, p_id uuid default null, p_ref text default null) returns void
  language plpgsql security definer set search_path = public as
$$ declare cid uuid; t text; begin
  if auth.uid() is null or public.tl_est_membre() then return; end if;
  if p_objet = 'contrat' then select client_id, 'Contrat ' || coalesce(numero, '') into cid, t from cc_contrats where id = p_id;
  elsif p_objet = 'facture' then select client_id, 'Facture ' || coalesce(numero, '') into cid, t from cc_factures where id = p_id;
  elsif p_objet = 'publication' then select client_id, titre into cid, t from cc_publications where id = p_id;
  elsif p_objet = 'document' and p_ref ~ '^c/[0-9a-f-]{36}/' then
    cid := substring(p_ref from '^c/([0-9a-f-]{36})/')::uuid; t := regexp_replace(p_ref, '^.*/(\d+-)?', '');
  else return; end if;
  if cid is null or cid not in (select public.pc_mes_entreprises()) then return; end if;
  if exists (select 1 from cc_consultations where user_id = auth.uid() and objet = p_objet
             and coalesce(objet_id::text, ref) = coalesce(p_id::text, p_ref) and le > now() - interval '1 minute') then return; end if;
  insert into cc_consultations (client_id, objet, objet_id, ref, titre, via, user_id, courriel)
  values (cid, p_objet, p_id, p_ref, t, 'portail', auth.uid(), auth.jwt() ->> 'email');
end $$;
revoke all on function public.pc_consulte(text, uuid, text) from public, anon;
grant execute on function public.pc_consulte(text, uuid, text) to authenticated;
