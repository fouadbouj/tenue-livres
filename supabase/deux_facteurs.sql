-- =====================================================================
--  Double authentification (code par courriel) + coffre-fort des mots de passe clicSÉQUR
--  À exécuter une fois dans Supabase › SQL editor. Rien ne change tant que la double
--  authentification n'est pas activée dans la Gestion (⚙ › Double authentification).
-- =====================================================================

-- 1. Sessions vérifiées : une session de connexion (claim « session_id » du jeton) devient vérifiée après le bon code
create table if not exists public.tl_2fa_sessions (
  session_id uuid primary key,
  user_id    uuid not null references auth.users on delete cascade,
  verifie_le timestamptz not null default now()
);
-- Codes envoyés (empreinte seulement, jamais le code en clair) : gérés uniquement par la fonction tl-2fa
create table if not exists public.tl_2fa_codes (
  session_id    uuid primary key,
  user_id       uuid not null references auth.users on delete cascade,
  code_hash     text not null,
  expire        timestamptz not null,
  essais        int not null default 0,
  envois        int not null default 1,
  premier_envoi timestamptz not null default now()
);
-- Réglages de sécurité (double authentification exigée ou non)
create table if not exists public.tl_securite (
  cle    text primary key,
  valeur jsonb not null default '{}'::jsonb,
  maj_le timestamptz not null default now()
);
insert into public.tl_securite (cle, valeur) values ('deux_facteurs', '{"actif": false}') on conflict (cle) do nothing;
alter table public.tl_2fa_sessions enable row level security;
alter table public.tl_2fa_codes    enable row level security;
alter table public.tl_securite     enable row level security;
-- (aucune politique : ces tables ne sont lues et écrites que par les fonctions ci-dessous et la fonction serveur)

create or replace function public.tl_2fa_requis() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (valeur->>'actif')::boolean from public.tl_securite where cle = 'deux_facteurs'), false)
$$;
create or replace function public.tl_2fa_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select not public.tl_2fa_requis()
      or exists (select 1 from public.tl_2fa_sessions
                 where user_id = auth.uid() and session_id = nullif(auth.jwt()->>'session_id', '')::uuid)
$$;

-- 2. Membres et administrateurs : tant que la session n'est pas vérifiée, l'accès aux données est refusé
--    (s'applique automatiquement à toutes les tables de la Gestion, de la Comptabilité et de l'intranet)
create or replace function public.tl_est_membre() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tl_membres where user_id = auth.uid()) and public.tl_2fa_ok()
$$;
create or replace function public.tl_est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tl_membres where user_id = auth.uid() and role = 'admin') and public.tl_2fa_ok()
$$;

-- État pour l'écran de connexion (lisible avant la vérification)
create or replace function public.tl_2fa_etat() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'membre',  exists (select 1 from public.tl_membres where user_id = auth.uid()),
    'requis',  public.tl_2fa_requis(),
    'verifie', exists (select 1 from public.tl_2fa_sessions
                       where user_id = auth.uid() and session_id = nullif(auth.jwt()->>'session_id', '')::uuid))
$$;
-- Activer / désactiver (administrateur dont la session est vérifiée)
create or replace function public.tl_2fa_regler(p_actif boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.tl_membres where user_id = auth.uid() and role = 'admin') then raise exception 'réservé aux administrateurs'; end if;
  if not exists (select 1 from public.tl_2fa_sessions where user_id = auth.uid() and session_id = nullif(auth.jwt()->>'session_id', '')::uuid) then
    raise exception 'vérifiez d''abord votre session avec un code';
  end if;
  update public.tl_securite set valeur = jsonb_build_object('actif', p_actif), maj_le = now() where cle = 'deux_facteurs';
end $$;
revoke all on function public.tl_2fa_regler(boolean) from public, anon;
grant execute on function public.tl_2fa_etat() to authenticated;
grant execute on function public.tl_2fa_regler(boolean) to authenticated;

-- 3. Coffre-fort des mots de passe clicSÉQUR (Supabase Vault : chiffré, jamais lisible dans les tables)
create table if not exists public.cc_secrets (
  client_id uuid primary key references public.cc_clients(id) on delete cascade,
  secret_id uuid not null,
  maj_le    timestamptz not null default now(),
  maj_par   text
);
alter table public.cc_secrets enable row level security;
drop policy if exists cc_secrets_lire on public.cc_secrets;
create policy cc_secrets_lire on public.cc_secrets for select using (public.tl_est_membre());  -- date de mise à jour seulement

-- Lecture et écriture : réservées à la fonction serveur tl-2fa (clé de service), qui vérifie le membre,
-- sa session vérifiée et son mot de passe, puis note la consultation au journal
create or replace function public.cc_secret_ecrire(p_client uuid, p_valeur text, p_par text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare s uuid;
begin
  select secret_id into s from public.cc_secrets where client_id = p_client;
  if p_valeur is null or p_valeur = '' then
    if s is not null then delete from vault.secrets where id = s; delete from public.cc_secrets where client_id = p_client; end if;
    return;
  end if;
  if s is null then
    s := vault.create_secret(p_valeur, 'clicsequr_' || p_client::text, 'Mot de passe clicSÉQUR du client ' || p_client::text);
    insert into public.cc_secrets (client_id, secret_id, maj_le, maj_par) values (p_client, s, now(), p_par);
  else
    perform vault.update_secret(s, p_valeur);
    update public.cc_secrets set maj_le = now(), maj_par = p_par where client_id = p_client;
  end if;
end $$;
create or replace function public.cc_secret_lire(p_client uuid) returns text
language sql stable security definer set search_path = public, vault as $$
  select d.decrypted_secret from public.cc_secrets c join vault.decrypted_secrets d on d.id = c.secret_id where c.client_id = p_client
$$;
revoke all on function public.cc_secret_ecrire(uuid, text, text) from public, anon, authenticated;
revoke all on function public.cc_secret_lire(uuid) from public, anon, authenticated;
grant execute on function public.cc_secret_ecrire(uuid, text, text) to service_role;
grant execute on function public.cc_secret_lire(uuid) to service_role;

-- 4. Demandes de documents : statut « traitée » (documents reçus et traités par le cabinet)
alter table public.cc_demandes drop constraint if exists cc_demandes_statut_check;
alter table public.cc_demandes add constraint cc_demandes_statut_check check (statut in ('à envoyer','envoyée','reçue','apportée au bureau','traitée','annulée'));

-- 5. Fiche client : fréquence des DAS et fin d'exercice TPS/TVQ (déjà fait si clients_das.sql a été exécuté)
alter table public.cc_clients add column if not exists das_frequence    text not null default 'mensuelle';
alter table public.cc_clients add column if not exists tps_fin_exercice text;

notify pgrst, 'reload schema';
