-- =====================================================================
-- Secrétaire WhatsApp (fonction serveur « wa-agent ») : mémoire des conversations,
-- action en attente de confirmation (« OK ») et journal de tout ce qui a été reçu, compris et fait.
-- À exécuter dans Supabase > SQL Editor. Peut être réexécuté sans risque.
-- Seule la fonction serveur (clé service) écrit ici; les membres du cabinet peuvent lire le journal.
-- =====================================================================

create table if not exists public.cc_wa_conversations (
  numero     text primary key,                       -- numéro WhatsApp de l'associé (ex. 15145551234)
  historique jsonb not null default '[]'::jsonb,     -- derniers échanges, pour le contexte de l'IA
  attente    jsonb,                                  -- action proposée, envoyée seulement après « OK »
  maj        timestamptz not null default now()
);

create table if not exists public.cc_wa_journal (
  id         bigserial primary key,
  wa_id      text unique,                            -- identifiant du message WhatsApp (évite de traiter deux fois un message renvoyé par Meta)
  numero     text not null,
  sens       text not null check (sens in ('reçu','envoyé','action','erreur')),
  texte      text,
  action     jsonb,
  created_at timestamptz not null default now()
);
create index if not exists cc_wa_journal_date on public.cc_wa_journal (created_at desc);

alter table public.cc_wa_conversations enable row level security;
alter table public.cc_wa_journal       enable row level security;

drop policy if exists cc_wa_journal_lire on public.cc_wa_journal;
create policy cc_wa_journal_lire on public.cc_wa_journal for select to authenticated using (public.tl_est_membre());
-- aucune politique sur cc_wa_conversations : réservée à la fonction serveur
