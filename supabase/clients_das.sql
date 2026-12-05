-- Fréquence des remises de DAS dans la fiche client (mensuelle, trimestrielle ou annuelle).
-- À exécuter une fois dans Supabase › SQL editor.
alter table public.cc_clients add column if not exists das_frequence text not null default 'mensuelle';
