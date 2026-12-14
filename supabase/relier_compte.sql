-- Relier directement un compte du portail (déjà créé par le client) au dossier d'un client, sans code d'invitation.
-- 1) Fonction pour la Gestion (bouton « Relier un compte existant »), réservée aux membres du cabinet.
create or replace function public.cc_relier_compte(p_client uuid, p_email text) returns text
  language plpgsql security definer set search_path = public as
$$ declare u uuid; em text := lower(trim(p_email)); begin
  if not public.tl_est_membre() then raise exception 'réservé au cabinet'; end if;
  select id into u from auth.users where lower(email) = em;
  if u is null then raise exception 'aucun compte du portail avec cette adresse : le client doit d''abord créer son compte'; end if;
  if exists (select 1 from public.tl_membres where user_id = u) then raise exception 'cette adresse est un compte du cabinet'; end if;
  if exists (select 1 from public.cc_acces where client_id = p_client and user_id = u) then return 'déjà relié'; end if;
  update public.cc_acces set user_id = u, joint_le = now()
   where id = (select id from public.cc_acces where client_id = p_client and user_id is null and lower(trim(courriel)) = em limit 1);
  if not found then insert into public.cc_acces (client_id, courriel, user_id, joint_le) values (p_client, em, u, now()); end if;
  return 'relié'; end $$;
revoke all on function public.cc_relier_compte(uuid, text) from public, anon;
grant execute on function public.cc_relier_compte(uuid, text) to authenticated;

-- 2) FINNECT, tout de suite : relie le compte de Yanick au dossier de Finnect.
--    Si son compte du portail utilise une autre adresse (voir le résultat ci-dessous), remplacez-la à la ligne « em ».
do $$ declare em text := 'yanick@thefinnect.com'; u uuid; c uuid; begin
  select id into c from public.cc_clients where nom ilike '%finnect%' order by created_at limit 1;
  select id into u from auth.users where lower(email) = lower(em);
  if c is null then raise notice 'Finnect introuvable'; return; end if;
  if u is null then raise notice 'Aucun compte du portail avec %', em; return; end if;
  delete from public.cc_acces where client_id = c and user_id is not null and user_id in (select user_id from public.tl_membres); -- un compte du cabinet relié par erreur
  if not exists (select 1 from public.cc_acces where client_id = c and user_id = u) then
    update public.cc_acces set user_id = u, joint_le = now() where id = (select id from public.cc_acces where client_id = c and user_id is null order by created_at limit 1);
    if not found then insert into public.cc_acces (client_id, courriel, user_id, joint_le) values (c, lower(em), u, now()); end if;
  end if; end $$;

-- 3) Résultat : tous les comptes du portail qui ressemblent à Yanick, et à quoi chacun est relié
select u.email as compte_du_portail, u.created_at::date as cree_le, u.last_sign_in_at as derniere_connexion,
       coalesce(string_agg(c.nom || ' (' || coalesce(c.type,'?') || ')', ', '), '— relié à rien —') as relie_a
  from auth.users u left join public.cc_acces a on a.user_id = u.id left join public.cc_clients c on c.id = a.client_id
 where u.email ilike '%yanick%' or u.email ilike '%finnect%' or u.id in (select user_id from public.cc_acces where client_id in (select id from public.cc_clients where nom ilike '%finnect%'))
 group by u.email, u.created_at, u.last_sign_in_at order by u.last_sign_in_at desc nulls last;
