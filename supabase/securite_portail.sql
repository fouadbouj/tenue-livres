-- Sécurité du portail : les clients ne lisent plus les champs internes de leur fiche.
-- Avant : la politique cc_cli_client laissait un client lire TOUTE la ligne cc_clients de ses entreprises
-- (notes internes, checklist, registre du REQ, liens, groupe, responsable, personnes à charge) par l'API.
-- Après : le portail passe par pc_mes_fiches(), qui renvoie la fiche sans ces champs, et la politique est retirée.
-- À exécuter une fois dans l'éditeur SQL de Supabase (sans danger si relancé). Le portail fonctionne avant et après.

create or replace function public.pc_mes_fiches()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(to_jsonb(c) - array['notes','checklist','registre','liens','groupe','responsable','personnes_charge'] order by c.nom), '[]'::jsonb)
  from public.cc_clients c
  where auth.uid() is not null
    and c.id in (select public.pc_mes_entreprises());
$$;
revoke all on function public.pc_mes_fiches() from public, anon;
grant execute on function public.pc_mes_fiches() to authenticated;

drop policy if exists cc_cli_client on public.cc_clients;
