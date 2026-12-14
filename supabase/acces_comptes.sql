-- Gestion › fiche client › Portail et documents : afficher le VRAI compte relié à chaque accès
-- (l'adresse avec laquelle la personne se connecte), pas seulement l'adresse inscrite sur l'invitation.
-- Réservé aux membres du cabinet. À exécuter une fois dans Supabase › SQL Editor.
create or replace function public.cc_acces_comptes(p_client uuid)
  returns table (acces_id uuid, user_id uuid, email text, nom text, cree_le timestamptz, derniere_connexion timestamptz)
  language sql stable security definer set search_path = public as
$$ select a.id, a.user_id, u.email::text, coalesce(d.profil->>'prenom', u.raw_user_meta_data->>'nom'), u.created_at, u.last_sign_in_at
     from public.cc_acces a
     join auth.users u on u.id = a.user_id
     left join public.pc_dossiers d on d.user_id = a.user_id
    where a.client_id = p_client and public.tl_est_membre() $$;
revoke all on function public.cc_acces_comptes(uuid) from public, anon;
grant execute on function public.cc_acces_comptes(uuid) to authenticated;

-- Vérification immédiate : comptes reliés à Finnect
select c.nom as client, a.courriel as invitation_envoyee_a, u.email as compte_relie, coalesce(d.profil->>'prenom', u.raw_user_meta_data->>'nom') as nom_du_compte, a.joint_le as relie_le
  from public.cc_acces a join public.cc_clients c on c.id = a.client_id
  left join auth.users u on u.id = a.user_id left join public.pc_dossiers d on d.user_id = a.user_id
 where c.nom ilike '%finnect%';
