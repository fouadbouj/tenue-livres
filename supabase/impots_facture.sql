-- Impôts perso → facture « à approuver »
-- Quand un dossier d'impôts passe à « terminée », la Gestion prépare une facture « à approuver », reliée au dossier.
-- Elle n'est visible ni par le client ni payable tant qu'elle n'est pas approuvée et envoyée.
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.cc_factures'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%statut%' loop
    execute format('alter table public.cc_factures drop constraint %I', c);
  end loop;
end $$;
alter table public.cc_factures add constraint cc_factures_statut_check
  check (statut in ('à approuver','à prélever','transmise','payée','rejetée','à payer','annulée'));
alter table public.cc_factures add column if not exists soumission_id uuid references public.pc_soumissions(id) on delete set null;
alter table public.cc_factures add column if not exists envoi jsonb;
-- le client ne voit pas une facture encore à approuver
drop policy if exists cc_fac_client on public.cc_factures;
create policy cc_fac_client on public.cc_factures for select
  using (statut not in ('annulée','à approuver') and client_id in (select public.pc_mes_entreprises()));
