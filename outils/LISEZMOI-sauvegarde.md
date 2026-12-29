# Sauvegarde mensuelle

Le 1er de chaque mois, GitHub Actions (« Sauvegarde mensuelle ») copie la base de données Supabase et tous les fichiers du
stockage, les chiffre avec votre phrase secrète (AES-256) et garde le fichier 90 jours dans les artefacts de l'exécution.

## Télécharger une sauvegarde
GitHub > dépôt tenue-livres > Actions > Sauvegarde mensuelle > choisir une exécution > Artifacts.

## Restaurer
1. Déchiffrer : `gpg -d sauvegarde-AAAA-MM.tar.gz.gpg | tar xz` (la phrase secrète est demandée).
2. Base : `pg_restore --no-owner --no-privileges -d "<chaîne de connexion du projet cible>" sauvegarde/base.dump`
   (dans un projet Supabase neuf; ne jamais restaurer par-dessus la base en service sans copie).
3. Fichiers : téléverser le contenu de `sauvegarde/stockage/<compartiment>/` dans les mêmes compartiments.

## Tester
Une fois par trimestre, restaurer la dernière sauvegarde dans un projet Supabase de test et ouvrir quelques dossiers.
Une sauvegarde jamais restaurée n'est pas une sauvegarde vérifiée.

## Numéros de compte des accords de DPA
Ils sont chiffrés avec la clé « cle_dpa » gardée dans Supabase Vault, qui n'est pas dans la sauvegarde.
Pour pouvoir les relire après une restauration dans un autre projet, gardez une copie de cette clé dans votre gestionnaire de mots de passe
(SQL Editor : `select decrypted_secret from vault.decrypted_secrets where name = 'cle_dpa';`), puis recréez-la dans le nouveau projet
avec `select vault.create_secret('<la clé>', 'cle_dpa');`.
