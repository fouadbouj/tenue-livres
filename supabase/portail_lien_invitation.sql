-- Portail : lier automatiquement un client à son dossier d'entreprise quand le cabinet l'a invité à SA PROPRE adresse.
-- Avant : seuls les particuliers étaient liés par courriel; une entreprise exigeait d'entrer le code d'invitation.
-- Maintenant : si un accès « En attente » (cc_acces sans compte) porte exactement l'adresse courriel confirmée
-- de la personne qui se connecte, son compte y est lié à la connexion. Sécuritaire : l'adresse doit être confirmée
-- et c'est le cabinet qui l'a inscrite sur l'invitation. À exécuter une fois dans Supabase › SQL Editor.

create or replace function public.pc_lier_par_courriel() returns int
  language plpgsql security definer set search_path = public as
$$ declare em text; n int := 0; k int := 0; r record; begin
  if auth.uid() is null then return 0; end if;
  select lower(email) into em from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if em is null then return 0; end if;
  -- 1. Particuliers dont la fiche porte cette adresse (comme avant)
  for r in select c.id from public.cc_clients c
            where lower(trim(c.courriel)) = em
              and (c.type = 'particulier' or c.forme ilike any (array['%particulier%','%individuelle%']))
              and not exists (select 1 from public.cc_acces a where a.client_id = c.id and a.user_id is not null)
  loop
    insert into public.cc_acces (client_id, courriel, user_id, joint_le) values (r.id, em, auth.uid(), now());
    n := n + 1;
  end loop;
  -- 2. Invitations en attente envoyées à cette adresse (entreprises comprises)
  update public.cc_acces a set user_id = auth.uid(), joint_le = now()
   where a.user_id is null and lower(trim(a.courriel)) = em
     and not exists (select 1 from public.cc_acces b where b.client_id = a.client_id and b.user_id = auth.uid());
  get diagnostics k = row_count;
  return n + k; end $$;
revoke all on function public.pc_lier_par_courriel() from public, anon;
grant execute on function public.pc_lier_par_courriel() to authenticated;

-- Vérification : les accès encore en attente
select c.nom as client, a.courriel, a.code from public.cc_acces a join public.cc_clients c on c.id = a.client_id
 where a.user_id is null order by c.nom;
