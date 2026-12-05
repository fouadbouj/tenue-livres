-- Courriels → tâches (IA) : la fonction cc-courriels lit les nouveaux courriels des boîtes choisies,
-- crée une tâche dans la fiche du client et prépare un brouillon de réponse dans Outlook (jamais envoyé).
-- À exécuter une fois dans Supabase › SQL editor.

-- Tâches : d'où vient la tâche et lien vers le courriel
alter table public.cc_taches add column if not exists source       text;   -- null = créée à la main; 'ia' = créée à partir d'un courriel
alter table public.cc_taches add column if not exists boite        text;   -- boîte Outlook du courriel
alter table public.cc_taches add column if not exists courriel_id  text;   -- identifiant Microsoft du courriel
alter table public.cc_taches add column if not exists courriel_lien text;  -- lien pour ouvrir le courriel dans Outlook

-- Courriels déjà analysés (évite de traiter deux fois le même courriel; sert de journal dans ⚙)
create table if not exists public.cc_courriels_ia (
  id              uuid primary key default gen_random_uuid(),
  boite           text not null,
  message_id      text not null,
  conversation_id text,
  recu_le         timestamptz,
  expediteur      text,
  objet           text,
  client_id       uuid references public.cc_clients(id) on delete set null,
  decision        text not null,            -- tache | info | ignore | erreur
  resume          text,
  tache_id        uuid references public.cc_taches(id) on delete set null,
  brouillon       boolean not null default false,
  created_at      timestamptz not null default now(),
  unique (boite, message_id)
);
alter table public.cc_courriels_ia enable row level security;
drop policy if exists cc_cia_lire on public.cc_courriels_ia;
create policy cc_cia_lire on public.cc_courriels_ia for select using (public.tl_est_membre());
create index if not exists cc_cia_recent on public.cc_courriels_ia (boite, recu_le desc);

-- Analyse automatique toutes les 15 minutes (pg_cron et pg_net déjà activés pour les rappels).
-- Remplacez VOTRE-CRON_SECRET par la même phrase que le secret CRON_SECRET des fonctions, puis exécutez :
-- select cron.schedule('cc-courriels-ia', '*/15 * * * *', $$
--   select net.http_post(
--     url := 'https://dluizzekoukuwskokyfz.supabase.co/functions/v1/cc-courriels',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','VOTRE-CRON_SECRET'),
--     body := '{"action":"analyser"}'::jsonb) $$);
