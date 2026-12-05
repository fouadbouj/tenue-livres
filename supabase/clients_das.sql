-- Fiche client : fréquence des remises de DAS et fin d'exercice propre à la TPS/TVQ (si différente de celle de l'impôt).
-- À exécuter une fois dans Supabase › SQL editor.
alter table public.cc_clients add column if not exists das_frequence     text not null default 'mensuelle';
alter table public.cc_clients add column if not exists tps_fin_exercice  text;  -- MM-JJ; vide = même que fin_exercice
