-- Gestion du cabinet : suivi de la correspondance des gouvernements (ARC, Revenu Québec, CNESST, Registraire…)
-- Lettres, avis de cotisation, demandes de renseignements, vérifications : date reçue, date limite, statut, responsable, PDF.
-- À exécuter une fois dans Supabase (projet dluizzekoukuwskokyfz) › SQL Editor. Peut être relancé sans danger.

create table if not exists public.cc_correspondances (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  client_id   uuid references public.cc_clients(id) on delete cascade,
  organisme   text not null default 'Revenu Québec',
  type        text not null default 'Lettre',
  recu_le     date not null default current_date,
  date_lettre date,
  date_limite date,
  reference   text,
  objet       text,
  annee       text,
  montant     numeric(12,2),
  statut      text not null default 'à traiter' check (statut in ('à traiter','en cours','répondu','fermé')),
  responsable text,
  notes       text,
  repondu_le  date,
  fichiers    jsonb not null default '[]'::jsonb,
  tache_id    uuid,
  auteur      text
);
create index if not exists cc_corr_client on public.cc_correspondances (client_id, recu_le desc);
create index if not exists cc_corr_ouvertes on public.cc_correspondances (statut, date_limite);

-- Réservé au cabinet (membres de l'équipe) : le client ne voit pas ce suivi dans son portail
alter table public.cc_correspondances enable row level security;
drop policy if exists cc_corr_cabinet on public.cc_correspondances;
create policy cc_corr_cabinet on public.cc_correspondances for all using (public.tl_est_membre()) with check (public.tl_est_membre());
