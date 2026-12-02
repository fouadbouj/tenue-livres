-- =====================================================================
-- Portail client — particuliers (ajout du 2 décembre 2026 : peut être réexécuté sans risque)
-- À exécuter dans Supabase > SQL Editor APRÈS portail_entreprise.sql.
--
-- 1. Un particulier qui crée son compte au portail avec le MÊME courriel que sa fiche dans la Gestion
--    est relié tout seul à son dossier (pas de code d'invitation). Son courriel doit être confirmé,
--    et seulement pour une fiche de particulier qui n'est encore reliée à aucun compte.
-- 2. Un client du portail sans dossier peut quand même écrire au cabinet et déposer un document
--    (avis de cotisation, pièce oubliée…) : la demande apparaît dans la Gestion.
-- =====================================================================

create or replace function public.pc_lier_par_courriel() returns int
  language plpgsql security definer set search_path = public as
$$ declare em text; n int := 0; r record; begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into em from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if em is null then return 0; end if;
  for r in select c.id from public.cc_clients c
            where lower(trim(c.courriel)) = em
              and (c.type = 'particulier' or c.forme ilike any (array['%particulier%','%individuelle%']))
              and not exists (select 1 from public.cc_acces a where a.client_id = c.id and a.user_id is not null)
  loop
    insert into public.cc_acces (client_id, courriel, user_id, joint_le) values (r.id, em, auth.uid(), now());
    n := n + 1;
  end loop;
  return n; end $$;
revoke all on function public.pc_lier_par_courriel() from public, anon;
grant execute on function public.pc_lier_par_courriel() to authenticated;

create table if not exists public.pc_messages (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  courriel   text,
  nom        text,
  texte      text not null default '',
  fichiers   jsonb not null default '[]'::jsonb,   -- [{path, nom, taille}] dans documents/p/<user_id>/suivi/
  traite_le  timestamptz,
  traite_par text,
  created_at timestamptz not null default now()
);
alter table public.pc_messages enable row level security;
drop policy if exists pc_msg_moi_lire on public.pc_messages;
drop policy if exists pc_msg_moi_creer on public.pc_messages;
drop policy if exists pc_msg_cabinet on public.pc_messages;
create policy pc_msg_moi_lire  on public.pc_messages for select using (user_id = auth.uid());
create policy pc_msg_moi_creer on public.pc_messages for insert with check (user_id = auth.uid() and traite_le is null);
create policy pc_msg_cabinet   on public.pc_messages for all using (public.tl_est_membre()) with check (public.tl_est_membre());

-- 3. Copie signée du contrat dans le portail : le client revoit les coordonnées bancaires qu'il a saisies
--    à l'annexe B (titulaire, institution, transit, 3 derniers chiffres du compte; jamais le numéro complet).
create or replace function public.pc_mon_accord(p_contrat uuid) returns table (titulaire text, institution text, transit text, compte_fin text, signe_le timestamptz)
  language sql stable security definer set search_path = public as
$$ select titulaire, institution, transit, right(compte, 3), signe_le from public.cc_dpa_accords
   where contrat_id = p_contrat and client_id in (select public.pc_mes_entreprises()) order by created_at desc limit 1 $$;
revoke all on function public.pc_mon_accord(uuid) from public, anon;
grant execute on function public.pc_mon_accord(uuid) to authenticated;
