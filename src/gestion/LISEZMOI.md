# Gestion du cabinet — code source

`public/centre.js` est **construit** à partir des modules de ce dossier. Ne pas le modifier directement.

1. Modifier le module voulu ici (`src/gestion/NN-sujet.js`).
2. Lancer `python3 build-gestion.py` à la racine du dépôt (ou `python3 build-gestion.py --verif` pour vérifier que `public/centre.js` est à jour).
3. Pousser `public/centre.js` avec les modules.

Les modules sont concaténés dans l'ordre de leur numéro, dans une seule fonction : ils partagent les mêmes variables
(`sb`, `CLI`, `$`, `esc`, `notify`, `jourISO`…). L'ordre compte : une constante doit être déclarée avant d'être utilisée au chargement.

| Module | Contenu |
|---|---|
| 00-base | connexion Supabase, journal d'activité, dates, chargement des données, rôles |
| 01-documents | onglet Documents (boîte de réception des demandes TPS/TVQ) |
| 02-clients | liste et fiches clients, imports T2 et Registraire, liste de suivi |
| 03-trousse | trousse d'accueil, sociétés liées, procurations (ARC, MR-69) |
| 04-fiche | pré-remplissage par NEQ, champs obligatoires de la fiche |
| 05-contrat | contrats de services (éditeur, envoi, signature) |
| 06-taches | tâches et journal |
| 07-echeancier | échéancier du cabinet |
| 08-configuration | ⚙ configuration, équipe et rôles, journal, échéancier par sorte |
| 09-impots-perso | impôts personnels reçus par le portail |
| 10-portail-entreprise | accès au portail, documents publiés, messages |
| 11-paiements | suivi des paiements aux gouvernements |
| 12-evenements | événements généraux (clics, navigation) |
| 13-facturation | factures, débits préautorisés (fichier Desjardins), état de compte |
| 14-questionnaires | demandes de service et réponses reçues |
| 15-rendez-vous | rendez-vous en ligne |
| 16-modeles-courriel | modèles de courriel (français et anglais) |
| 17-fin-mandat | fin de mandat |
| 18-evenements-dossiers | événements : dossiers, contrats, tâches, échéancier |
| 19-connexion-historique | connexion et bouton Précédent |
| 20-assistant-ia | assistant IA |
| 21-import-clients | import de clients (TaxCycle, Excel), doublons, coffre clicSÉQUR, double authentification |
| 22-calendrier-config | calendrier des rendez-vous, blocs de ⚙, trousse de test |
| 23-tableau-de-bord | tableau de bord |
| 24-commandes | commandes de services en ligne |
| 25-correspondance | correspondance des gouvernements |
| 26-desjardins-essai | fichier d'essai Desjardins |
| 27-sans-contrat | « Pas de contrat pour ce client » |
| 28-maj-contrats | mise à jour des contrats envoyés non signés |
| 29-documents-zip | téléchargement .zip des documents reçus |
