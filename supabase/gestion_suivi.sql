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
