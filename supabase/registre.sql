-- =====================================================================
-- Gestion du cabinet — mise à jour annuelle au Registraire des entreprises (3 décembre 2026; peut être réexécuté)
-- Dans la fiche d'une entreprise : mode de production (jumelée à la déclaration de revenus ou non),
-- identifiant clicSÉQUR (jamais de mot de passe), date limite de l'état des renseignements, dernière déclaration produite.
-- {"mode":"jumelee"|"separee","id":"…","ech":"aaaa-mm-jj","fait":"aaaa-mm-jj"}
-- =====================================================================
alter table public.cc_clients add column if not exists registre jsonb not null default '{}'::jsonb;
