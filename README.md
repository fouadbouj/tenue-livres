# Intranet Boujrad CPA Inc.

- `src/index.html` : la page du logiciel (HTML et styles)
- `src/js/` : le code du logiciel, rangé par module (01-base, 02-plan, 03-classement, … 14-conciliation, 15-rapports, 17-comptes-lies, 22-paie, 25-boite…), assemblé dans l’ordre des numéros
- `build.py` : génère `public/index.html` et `public/app.js` → `python3 build.py src/index.html`
- `public/` : ce que Netlify publie (`config.js` = URL Supabase + clé publique seulement)
- `supabase/` : schéma SQL et fonction IA (la clé Anthropic reste dans les secrets Supabase, jamais ici)

## Envoi de courriels aux clients (Microsoft 365)
Les fonctions `tl-email`, `cc-rappels` et `cc-avis` envoient depuis la boîte Outlook du cabinet (admin@boujradcpa.com) par Microsoft Graph.
1. Microsoft Entra > Inscriptions d'applications > Nouvelle inscription « Portail Boujrad CPA » (locataire unique).
2. Autorisations d'API > Microsoft Graph > Autorisations d'application > `Mail.Send`, puis « Accorder un consentement d'administrateur ».
3. Certificats et secrets > Nouveau secret client (24 mois : le renouveler avant l'échéance).
4. Secrets Supabase : `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `COURRIEL_EXPEDITEUR` = `admin@boujradcpa.com` (adresse principale de la boîte), `NOTIF_CABINET`, `SITE_URL`, `CRON_SECRET`.
Resend reste possible à la place (secret `RESEND_API_KEY`) si les secrets MS_* sont absents.

## Portail client et Centre clients
- `public/portail.html` : les clients créent leur compte, remplissent le formulaire (nouveau ou existant) et déposent leurs documents d'impôt.
- `public/centre.html` : l'équipe gère les clients TPS/TVQ, les rappels automatiques et les documents reçus, et consulte les dossiers du portail.
- Les rappels TPS/TVQ envoient vers le portail client (connexion obligatoire) ; la bonne période s'ouvre directement. Si l'entreprise n'a encore aucun compte lié, le courriel contient un code d'invitation.

Installation (une fois) :
1. Supabase → SQL Editor : exécuter `supabase/portail_centre.sql`, puis `supabase/portail_entreprise.sql`, puis `supabase/centre_dossiers.sql` (fiches clients, contrats, tâches, échéancier), puis `supabase/facturation.sql` (factures, accords de DPA, fichiers Desjardins).
2. Edge Functions : créer `cc-rappels` et `cc-avis` (avis au client quand le cabinet publie un document à payer, avis au cabinet quand le client confirme son paiement, rappel 5 jours avant la date limite) avec le code des dossiers correspondants.
3. Secrets des fonctions : `RESEND_API_KEY`, `CRON_SECRET` (une phrase secrète au choix), facultatif `NOTIF_CABINET` (courriel du cabinet averti à chaque dépôt), `SITE_URL` = `https://app.boujradcpa.com`.
4. Database → Extensions : activer `pg_cron` et `pg_net`, puis exécuter la commande `cron.schedule` en bas de `portail_centre.sql` (avec l'adresse du projet et le secret).
5. Authentication → Sign In / Providers → Email : réactiver « Confirm email » est recommandé pour le portail (les clients confirment leur courriel).

### Rappel de paiement automatique
Après pg_cron et pg_net, exécuter la commande `cron.schedule('cc-avis-rappels', …)` qui se trouve en commentaire à la fin de `supabase/portail_entreprise.sql`. Les avis au cabinet partent vers `NOTIF_CABINET` s'il est défini ; sinon, la notification apparaît seulement dans l'onglet Paiements du Centre clients.

## Gestion du cabinet — ajouts de décembre 2026 (supabase/gestion_suivi.sql)
- **Modèles de courriel** (`public/courriels.js`, ⚙ › Modèles de courriel) : fiche › Envoyer au client › Courriel.
- **Relances automatiques** (fonction `cc-rappels`, `{relances:true}`) : factures impayées (jours réglables dans Facturation › Paramètres), MR-69 à signer, autorisations ARC à confirmer. La Gestion lance la tournée une fois par jour.
- **État de compte** : fiche › Facturation (PDF ou courriel).
- **Procurations à obtenir** : tableau de bord (ARC et Revenu Québec par client actif).
- **Famille et sociétés liées, personnes à charge** : fiche (colonnes `liens`, `personnes_charge`).
- **Lettre de fin de mandat** : Fin de mandat › 3.
- **Rendez-vous en ligne** : `public/rdv.html` + fonction `cc-rdv` + onglet Rendez-vous (table `cc_rendezvous`, paramètres « rdv »).
- **Rôles** : administrateur / employé (tl_membres.role : admin / membre), ⚙ › Équipe et rôles. **Journal d'activité** : table `cc_journal`, ⚙ › Journal.
