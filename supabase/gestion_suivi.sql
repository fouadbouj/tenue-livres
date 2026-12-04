-- Gestion du cabinet : relances, état de compte, liens entre fiches, procurations, rendez-vous, rôles et journal d'activité.
-- À exécuter une fois dans Supabase (projet dluizzekoukuwskokyfz) › SQL Editor. Peut être relancé sans danger.

-- 1. Relances automatiques (factures impayées, MR-69 à signer)
alter table public.cc_factures     add column if not exists relances int not null default 0;
alter table public.cc_factures     add column if not exists derniere_relance timestamptz;
alter table public.cc_publications add column if not exists relances int not null default 0;
alter table public.cc_publications add column if not exists derniere_relance timestamptz;

-- 2. Famille et sociétés liées, personnes à charge (prénom, année de naissance, lien : jamais de NAS)
alter table public.cc_clients add column if not exists liens jsonb not null default '[]'::jsonb;
alter table public.cc_clients add column if not exists personnes_charge jsonb not null default '[]'::jsonb;

-- 3. Rôles : « admin » (administrateur, voit tout) et « membre » (employé).
-- Les employés ne voient ni ne modifient la facturation, les accords de débits préautorisés ni les lots Desjardins;
-- ils peuvent seulement créer une facture « à approuver » (dossier d'impôts terminé).
-- ⚠ Avant d'exécuter : vérifiez que vous et votre père êtes « admin » (Gestion › ⚙ › Équipe et rôles, ou la table tl_membres).
drop policy if exists cc_fac_cabinet on public.cc_factures;
drop policy if exists cc_fac_lire    on public.cc_factures;
drop policy if exists cc_fac_creer   on public.cc_factures;
drop policy if exists cc_fac_maj     on public.cc_factures;
drop policy if exists cc_fac_sup     on public.cc_factures;
create policy cc_fac_lire  on public.cc_factures for select using (public.tl_est_membre());
create policy cc_fac_creer on public.cc_factures for insert with check (public.tl_est_admin() or (public.tl_est_membre() and statut = 'à approuver'));
create policy cc_fac_maj   on public.cc_factures for update using (public.tl_est_admin()) with check (public.tl_est_admin());
create policy cc_fac_sup   on public.cc_factures for delete using (public.tl_est_admin());
drop policy if exists cc_dpa_cabinet on public.cc_dpa_accords;
create policy cc_dpa_cabinet on public.cc_dpa_accords for all using (public.tl_est_admin()) with check (public.tl_est_admin());
drop policy if exists cc_lot_cabinet on public.cc_lots_dpa;
create policy cc_lot_cabinet on public.cc_lots_dpa for all using (public.tl_est_admin()) with check (public.tl_est_admin());

-- 4. Journal d'activité : qui a fait quoi et quand (lecture : administrateurs; personne ne peut le modifier ni l'effacer)
create table if not exists public.cc_journal (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id    uuid default auth.uid(),
  qui        text,
  table_nom  text,
  action     text,
  client_id  uuid,
  objet_id   text,
  texte      text
);
create index if not exists cc_journal_date on public.cc_journal (created_at desc);
create index if not exists cc_journal_client on public.cc_journal (client_id, created_at desc);
alter table public.cc_journal enable row level security;
drop policy if exists cc_jrn_ecrire on public.cc_journal;
drop policy if exists cc_jrn_lire   on public.cc_journal;
create policy cc_jrn_ecrire on public.cc_journal for insert with check (public.tl_est_membre() and user_id = auth.uid());
create policy cc_jrn_lire   on public.cc_journal for select using (public.tl_est_admin());

-- 5. Rendez-vous en ligne (page publique rdv.html; réservations faites par la fonction cc-rdv)
create table if not exists public.cc_rendezvous (
  id         uuid primary key default gen_random_uuid(),
  debut      timestamptz not null,
  fin        timestamptz not null,
  nom        text not null,
  courriel   text not null,
  telephone  text,
  motif      text,
  mode       text not null default 'bureau',
  message    text,
  client_id  uuid references public.cc_clients(id) on delete set null,
  statut     text not null default 'confirmé' check (statut in ('confirmé','annulé')),
  annule_le  timestamptz,
  annule_par text,
  note       text,
  jeton      text not null unique default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now()
);
alter table public.cc_rendezvous add column if not exists conseiller   text;   -- adresse Microsoft 365 de la personne qui reçoit le rendez-vous
alter table public.cc_rendezvous add column if not exists evenement_id text;   -- événement créé dans son agenda Outlook
alter table public.cc_rendezvous add column if not exists lien_visio   text;   -- lien Teams
drop index if exists public.cc_rdv_plage;
create unique index if not exists cc_rdv_plage2 on public.cc_rendezvous (debut, coalesce(conseiller, '')) where statut = 'confirmé';
alter table public.cc_rendezvous enable row level security;
drop policy if exists cc_rdv_cabinet on public.cc_rendezvous;
create policy cc_rdv_cabinet on public.cc_rendezvous for all using (public.tl_est_membre()) with check (public.tl_est_membre());

-- 6. Accusés de réception envoyés aux clients quand ils déposent des documents (évite les doublons; lu seulement par la fonction cc-avis)
create table if not exists public.cc_accuses (
  id        bigint generated always as identity primary key,
  user_id   uuid not null,
  cle       text not null,
  envoye_le timestamptz not null default now()
);
create index if not exists cc_accuses_cle on public.cc_accuses (user_id, cle, envoye_le desc);
alter table public.cc_accuses enable row level security;
