-- Tâches programmées du cabinet : les active (ou les répare) en une seule fois.
-- À exécuter dans Supabase › SQL Editor. Peut être exécuté plusieurs fois sans danger.
--
-- Le secret CRON_SECRET est repris automatiquement d'une tâche programmée qui existe déjà.
-- S'il n'en existe aucune, remplacez COLLER-ICI-LE-CRON_SECRET (ligne ci-dessous) par la valeur
-- du secret CRON_SECRET des fonctions (Supabase › Edge Functions › Secrets). Ne l'envoyez à personne.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $do$
declare
  s text;
  base text := 'https://dluizzekoukuwskokyfz.supabase.co/functions/v1/';
  appel text := $f$select net.http_post(url := %L, headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',%L), body := %L::jsonb)$f$;
begin
  select coalesce(substring(command from 'x-cron-secret''\s*,\s*''([^'']+)'''), substring(command from '"x-cron-secret"\s*:\s*"([^"]+)"'))
    into s from cron.job where command like '%x-cron-secret%' limit 1;
  if s is null or s ~ '^(VOTRE|TA-|<)' then s := 'COLLER-ICI-LE-CRON_SECRET'; end if;
  if s = 'COLLER-ICI-LE-CRON_SECRET' then
    raise exception 'Aucune tâche programmée existante : remplacez COLLER-ICI-LE-CRON_SECRET dans ce fichier par la valeur du secret CRON_SECRET, puis exécutez de nouveau.';
  end if;

  -- Courriels → tâches (IA) : toutes les 15 minutes (toujours recréée, pour corriger un ancien secret)
  perform cron.unschedule(jobid) from cron.job where jobname = 'cc-courriels-ia';
  perform cron.schedule('cc-courriels-ia', '*/15 * * * *', format(appel, base || 'cc-courriels', s, '{"action":"analyser"}'));

  -- Rappels aux clients (échéances), chaque jour à 8 h (13 h UTC) : seulement s'ils n'existent pas déjà
  if not exists (select 1 from cron.job where command like '%cc-rappels%' and command like '%auto%') then
    perform cron.schedule('cc-rappels', '0 13 * * *', format(appel, base || 'cc-rappels', s, '{"auto":true}'));
  end if;
  -- Rappels de paiement des taxes publiées au portail
  if not exists (select 1 from cron.job where command like '%cc-avis%') then
    perform cron.schedule('cc-avis-rappels', '5 13 * * *', format(appel, base || 'cc-avis', s, '{"action":"rappels"}'));
  end if;
  -- Sommaire du mois par courriel, le 1er de chaque mois
  if not exists (select 1 from cron.job where command like '%sommaire%') then
    perform cron.schedule('cc-sommaire-mensuel', '10 13 1 * *', format(appel, base || 'cc-rappels', s, '{"sommaire":true}'));
  end if;
end
$do$;

-- Résultat : les tâches programmées et leur dernière exécution
select j.jobname as tache, j.schedule as horaire, j.active as active,
       (select d.status || ' le ' || to_char(d.start_time at time zone 'America/Toronto', 'YYYY-MM-DD HH24:MI')
          from cron.job_run_details d where d.jobid = j.jobid order by d.start_time desc limit 1) as derniere_execution
from cron.job j order by j.jobname;
