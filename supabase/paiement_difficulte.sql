-- Taxes à payer : le client peut indiquer qu'il ne pourra pas payer à temps (entente de paiement, paiement partiel, autre).
-- Le cabinet reçoit une tâche et les rappels quotidiens s'arrêtent (seul le rappel du jour même reste).
-- À exécuter une fois dans Supabase › SQL editor.
alter table public.cc_publications add column if not exists difficulte_le timestamptz;
alter table public.cc_publications add column if not exists difficulte    jsonb;   -- {choix, message}

create or replace function public.pc_difficulte(p_id uuid, p_choix text, p_message text) returns void
language plpgsql security definer set search_path = public as $$
declare p record; c record; ch text := left(coalesce(p_choix, 'Autre'), 80); msg text := left(coalesce(p_message, ''), 1000);
begin
  select * into p from public.cc_publications where id = p_id and client_id in (select public.pc_mes_entreprises());
  if p.id is null then raise exception 'document introuvable'; end if;
  if p.paye_le is not null then return; end if;
  select nom into c from public.cc_clients where id = p.client_id;
  update public.cc_publications set difficulte_le = now(), difficulte = jsonb_build_object('choix', ch, 'message', msg) where id = p_id;
  insert into public.cc_taches (client_id, titre, details, echeance, priorite)
  values (p.client_id,
          'Difficulté de paiement : ' || ch,
          coalesce(c.nom, '') || ' ne pourra pas payer à temps : ' || p.titre ||
            coalesce(' — ' || to_char(p.montant, 'FM999G999G990D00') || ' $', '') ||
            coalesce(', date limite le ' || to_char(p.echeance, 'YYYY-MM-DD'), '') || '.' ||
            case when msg <> '' then E'\nMessage du client : ' || msg else '' end ||
            E'\nÀ faire : communiquer avec le client; au besoin, demander une entente de paiement à Revenu Québec ou à l''ARC (procuration).',
          current_date, 'haute');
end $$;
revoke all on function public.pc_difficulte(uuid, text, text) from public, anon;
grant execute on function public.pc_difficulte(uuid, text, text) to authenticated;
notify pgrst, 'reload schema';
