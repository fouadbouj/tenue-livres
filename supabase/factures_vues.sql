-- Suivi des consultations de factures : chaque ouverture de la facture par le client (lien « Payer / voir la facture » du courriel,
-- ou bouton dans le portail) ajoute { le, via } dans cc_factures.vues. À exécuter une fois dans l'éditeur SQL (sans danger si relancé).
alter table public.cc_factures add column if not exists vues jsonb not null default '[]'::jsonb;

-- Consultation dans le portail (client connecté) : seulement pour ses propres factures
create or replace function public.pc_facture_vue(p_facture uuid) returns void
  language plpgsql security definer set search_path = public as
$$ begin
  update public.cc_factures f
     set vues = (case when jsonb_array_length(f.vues) >= 100 then f.vues - 0 else f.vues end)
                || jsonb_build_array(jsonb_build_object('le', now(), 'via', 'portail'))
   where f.id = p_facture
     and f.client_id in (select public.pc_mes_entreprises())
     and not public.tl_est_membre();          -- les visites du cabinet ne comptent pas
end $$;
revoke all on function public.pc_facture_vue(uuid) from public, anon;
grant execute on function public.pc_facture_vue(uuid) to authenticated;
