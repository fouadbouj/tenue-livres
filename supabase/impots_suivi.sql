-- Impôts perso : date de réception (premier arrivé, premier servi), autorisations signées et déclaration transmise.
-- À exécuter une fois dans Supabase › SQL editor.
alter table public.pc_soumissions add column if not exists recu_le     timestamptz;  -- quand le client a cliqué « Envoyer »
alter table public.pc_soumissions add column if not exists signe_le    timestamptz;  -- autorisations T183 / TP-1000 signées
alter table public.pc_soumissions add column if not exists transmis_le timestamptz;  -- déclaration transmise à l'ARC et à Revenu Québec

-- Dossiers déjà reçus : date approximative (dernière mise à jour)
update public.pc_soumissions set recu_le = updated_at where recu_le is null and statut <> 'brouillon';

-- La date de réception se met toute seule la première fois que le dossier devient « reçue »;
-- seul le cabinet peut changer « signé » et « transmis »
create or replace function public.pc_suivi_dates() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.statut = 'reçue' and new.recu_le is null then new.recu_le := now(); end if;
  if tg_op = 'UPDATE' and not public.tl_est_membre() then
    new.recu_le := coalesce(old.recu_le, new.recu_le);
    new.signe_le := old.signe_le;
    new.transmis_le := old.transmis_le;
  end if;
  return new;
end $$;
drop trigger if exists pc_suivi_dates on public.pc_soumissions;
create trigger pc_suivi_dates before insert or update on public.pc_soumissions
  for each row execute function public.pc_suivi_dates();

notify pgrst, 'reload schema';
