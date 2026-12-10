-- =====================================================================
-- Commandes de services en ligne (portail client)
-- Le client choisit un service « offert en ligne » du catalogue (Gestion › Facturation › Paramètres),
-- décrit sa demande, dépose ses documents, accepte le devis et enregistre sa carte (Stripe, sans débit).
-- La carte est débitée seulement à la livraison, du montant de la facture, jamais plus que le devis accepté :
-- le cabinet ne détient aucune avance d'honoraires (pas de compte en fidéicommis requis).
-- À exécuter dans Supabase > SQL Editor APRÈS services.sql et facturation.sql. Peut être réexécuté sans risque.
-- =====================================================================

create sequence if not exists public.cc_commande_seq;

create table if not exists public.cc_commandes (
  id             uuid primary key default gen_random_uuid(),
  numero         text unique,                                   -- CMD-2026-0001
  user_id        uuid references auth.users(id) on delete set null,  -- compte du portail qui commande
  client_id      uuid references public.cc_clients(id) on delete set null,
  service        text not null,                                 -- description du catalogue
  groupe         text,
  mode           text not null default 'fixe' check (mode in ('fixe','évaluation')),
  prix           numeric(10,2),                                 -- honoraires avant taxes
  frais          numeric(10,2),                                 -- frais gouvernementaux non taxables
  frais_desc     text,
  details        text,                                          -- la demande, dans les mots du client
  contact        jsonb not null default '{}'::jsonb,            -- nom, courriel, telephone, pour
  fichiers       jsonb not null default '[]'::jsonb,
  statut         text not null default 'brouillon' check (statut in ('brouillon','à évaluer','prix proposé','reçue','en cours','terminée','paiement refusé','annulée')),
  proposition    text,                                          -- message du cabinet avec le prix (service sur évaluation)
  devis          jsonb,                                         -- devis accepté : montants, texte, date et heure, navigateur
  stripe_client  text,
  stripe_session text,
  stripe_pm      text,
  carte          text,                                          -- « Visa •••• 4242 » (jamais le numéro)
  stripe_pi      text,
  facture_id     uuid references public.cc_factures(id) on delete set null,
  vu             boolean not null default false,
  recu_le        timestamptz,
  termine_le     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists cc_commandes_user on public.cc_commandes(user_id);

create or replace function public.cc_commande_numero() returns trigger language plpgsql as
$$ begin if new.numero is null then new.numero := 'CMD-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.cc_commande_seq')::text, 4, '0'); end if; return new; end $$;
drop trigger if exists cc_commande_numero on public.cc_commandes;
create trigger cc_commande_numero before insert on public.cc_commandes for each row execute function public.cc_commande_numero();

alter table public.cc_commandes enable row level security;
drop policy if exists cc_cmd_cabinet on public.cc_commandes;
drop policy if exists cc_cmd_client on public.cc_commandes;
create policy cc_cmd_cabinet on public.cc_commandes for all using (public.tl_est_membre()) with check (public.tl_est_membre());
create policy cc_cmd_client  on public.cc_commandes for select using (user_id = auth.uid());
-- Le client n'écrit jamais directement dans la table : il passe par les fonctions ci-dessous et par la fonction serveur cc-commande
-- (carte, envoi). Le prix vient toujours du catalogue du cabinet, jamais du navigateur.

-- Catalogue public : seulement les services cochés « offert en ligne », sans aucun autre paramètre de facturation.
create or replace function public.pc_catalogue_en_ligne() returns jsonb
  language sql stable security definer set search_path = public as
$$ select coalesce(jsonb_agg(jsonb_build_object('d', s->>'d', 'g', s->>'g', 'm', s->'m', 'f', s->'f', 'fd', s->>'fd',
          'u', s->>'u', 'inc', s->>'inc', 'docs', s->>'docs', 'dl', s->>'dl')), '[]'::jsonb)
     from public.cc_parametres p, jsonb_array_elements(coalesce(p.valeur->'services','[]'::jsonb)) s
    where p.cle = 'facturation' and (s->>'en') = 'true' $$;
grant execute on function public.pc_catalogue_en_ligne() to anon, authenticated;

-- Le client commence une commande (ou reprend son brouillon pour le même service)
create or replace function public.pc_commande_creer(p_service text) returns uuid
  language plpgsql security definer set search_path = public as
$$ declare s jsonb; v uuid; m numeric; f numeric; u record; begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  select x into s from public.cc_parametres p, jsonb_array_elements(coalesce(p.valeur->'services','[]'::jsonb)) x
   where p.cle = 'facturation' and (x->>'en') = 'true' and x->>'d' = p_service limit 1;
  if s is null then raise exception 'service non offert en ligne'; end if;
  select id into v from public.cc_commandes where user_id = auth.uid() and service = p_service and statut = 'brouillon' order by created_at desc limit 1;
  if v is not null then return v; end if;
  m := nullif(regexp_replace(coalesce(s->>'m',''), '[^0-9.]', '', 'g'), '')::numeric;
  if coalesce(s->>'u','') <> '' then m := null; end if;   -- prix à l'heure, par mois ou par unité : sur évaluation (le taux est affiché au client)
  f := nullif(regexp_replace(coalesce(s->>'f',''), '[^0-9.]', '', 'g'), '')::numeric;
  select email, raw_user_meta_data->>'nom' as nom into u from auth.users where id = auth.uid();
  insert into public.cc_commandes (user_id, client_id, service, groupe, mode, prix, frais, frais_desc, contact)
  values (auth.uid(),
          (select a.client_id from public.cc_acces a where a.user_id = auth.uid() order by a.joint_le desc nulls last limit 1),
          p_service, s->>'g', case when coalesce(m,0) > 0 then 'fixe' else 'évaluation' end,
          case when coalesce(m,0) > 0 then m end, case when coalesce(f,0) > 0 then f end, nullif(s->>'fd',''),
          jsonb_build_object('nom', coalesce(u.nom,''), 'courriel', u.email))
  returning id into v;
  return v; end $$;

-- Le client enregistre sa demande et ses documents (brouillon, ou après une proposition de prix)
create or replace function public.pc_commande_maj(p_id uuid, p_details text, p_contact jsonb, p_fichiers jsonb) returns void
  language plpgsql security definer set search_path = public as
$$ begin
  update public.cc_commandes
     set details = coalesce(left(p_details, 8000), details),
         contact = case when p_contact is null then contact else jsonb_build_object(
                     'nom', left(coalesce(p_contact->>'nom',''),120), 'pour', left(coalesce(p_contact->>'pour',''),160),
                     'telephone', left(coalesce(p_contact->>'telephone',''),40), 'courriel', contact->>'courriel') end,
         fichiers = coalesce(p_fichiers, fichiers), updated_at = now()
   where id = p_id and user_id = auth.uid() and statut in ('brouillon','prix proposé');
  if not found then raise exception 'commande introuvable ou déjà envoyée'; end if; end $$;

-- Le client annule tant que le travail n'est pas commencé
create or replace function public.pc_commande_annuler(p_id uuid) returns void
  language plpgsql security definer set search_path = public as
$$ begin
  update public.cc_commandes set statut = 'annulée', updated_at = now()
   where id = p_id and user_id = auth.uid() and statut in ('brouillon','à évaluer','prix proposé','reçue');
  if not found then raise exception 'cette commande ne peut plus être annulée en ligne : écrivez-nous'; end if; end $$;

-- Stockage : les documents de la commande vont dans o/<id de la commande>/…  (le cabinet y a déjà accès par doc_cabinet)
drop policy if exists doc_cmd_ajout on storage.objects;
drop policy if exists doc_cmd_lire on storage.objects;
drop policy if exists doc_cmd_suppr on storage.objects;
create policy doc_cmd_ajout on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = 'o'
              and (storage.foldername(name))[2] in (select id::text from public.cc_commandes where user_id = auth.uid() and statut in ('brouillon','prix proposé')));
create policy doc_cmd_lire on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = 'o'
         and (storage.foldername(name))[2] in (select id::text from public.cc_commandes where user_id = auth.uid()));
create policy doc_cmd_suppr on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = 'o'
         and (storage.foldername(name))[2] in (select id::text from public.cc_commandes where user_id = auth.uid() and statut in ('brouillon','prix proposé')));
