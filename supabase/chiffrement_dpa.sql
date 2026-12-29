-- Chiffrement des numéros de compte bancaire des accords de DPA.
-- La clé est gardée dans Supabase Vault (secret « cle_dpa »), jamais dans le code ni dans le navigateur.
-- Après : la colonne « compte » ne garde que les 4 derniers chiffres (ex. xxxxx1234); le numéro complet est chiffré
-- dans « compte_chiffre » et ne se lit qu'avec cc_dpa_comptes(), réservée aux membres du cabinet (double authentification).
-- À exécuter une fois dans l'éditeur SQL de Supabase (sans danger si relancé).

create extension if not exists pgcrypto with schema extensions;
create extension if not exists supabase_vault;

-- 1. La clé (créée une seule fois)
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'cle_dpa') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cle_dpa', 'Clé de chiffrement des numéros de compte des accords de DPA');
  end if;
end $$;

create or replace function public.cc_dpa_cle() returns text
  language sql stable security definer set search_path = public as
$$ select decrypted_secret from vault.decrypted_secrets where name = 'cle_dpa' $$;
revoke all on function public.cc_dpa_cle() from public, anon, authenticated;

-- 2. Colonne chiffrée et masque
alter table public.cc_dpa_accords add column if not exists compte_chiffre bytea;
alter table public.cc_dpa_accords drop constraint if exists cc_dpa_accords_compte_check;
alter table public.cc_dpa_accords add constraint cc_dpa_accords_compte_check check (compte ~ '^[0-9x-]{4,12}$');

-- 3. À chaque enregistrement : un numéro en clair est chiffré, puis remplacé par son masque
create or replace function public.cc_dpa_chiffrer() returns trigger
  language plpgsql security definer set search_path = public as
$$ declare n text; begin
  if new.compte ~ '^[0-9-]+$' then
    n := regexp_replace(new.compte, '\D', '', 'g');
    new.compte_chiffre := extensions.pgp_sym_encrypt(n, public.cc_dpa_cle());
    new.compte := repeat('x', greatest(length(n) - 4, 0)) || right(n, 4);
  elsif tg_op = 'UPDATE' then
    new.compte_chiffre := coalesce(new.compte_chiffre, old.compte_chiffre);
  end if;
  return new;
end $$;
drop trigger if exists cc_dpa_chiffrer on public.cc_dpa_accords;
create trigger cc_dpa_chiffrer before insert or update on public.cc_dpa_accords
  for each row execute function public.cc_dpa_chiffrer();

-- 4. Chiffrer les accords déjà enregistrés
update public.cc_dpa_accords set compte = compte where compte ~ '^[0-9-]+$';

-- 5. Lecture des numéros complets : membres du cabinet seulement (fichiers Desjardins, export Rotessa, bouton « Voir »)
create or replace function public.cc_dpa_comptes() returns table (id uuid, compte text)
  language plpgsql stable security definer set search_path = public as
$$ begin
  if not public.tl_est_membre() then raise exception 'réservé au cabinet'; end if;
  return query select a.id, extensions.pgp_sym_decrypt(a.compte_chiffre, public.cc_dpa_cle())
    from public.cc_dpa_accords a where a.compte_chiffre is not null;
end $$;
revoke all on function public.cc_dpa_comptes() from public, anon;
grant execute on function public.cc_dpa_comptes() to authenticated;

-- Vérification : aucun numéro complet ne doit rester en clair (résultat attendu : 0)
select count(*) as comptes_en_clair from public.cc_dpa_accords where compte ~ '^[0-9-]+$';
