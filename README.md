# AI Horizon

Site Next.js 16 pour la formation pratique en intelligence artificielle à Oujda. Français en V1. Les routes et le contenu sont séparés pour faciliter une future localisation arabe (RTL) et anglaise.

## Démarrage

```bash
npm install
cp .env.example .env.local
npm run dev
```

Ouvrir http://localhost:3000. Avec la base locale activée, les diagnostics, contacts, préinscriptions et demandes d’organisations sont réellement enregistrés dans SQLite. Sans aucune base configurée, les formulaires signalent une erreur 503.

## Supabase

Créer un projet Supabase, puis exécuter `supabase/migrations/001_initial.sql` dans l’éditeur SQL. `supabase/seed.sql` contient des formations de développement et ne doit pas être exécuté automatiquement en production. Renseigner les variables de `.env.local`. La clé `SUPABASE_SERVICE_ROLE_KEY` est strictement côté serveur ; ne jamais lui donner le préfixe `NEXT_PUBLIC_`.

Créer le premier administrateur dans Supabase Authentication, puis insérer manuellement son UUID dans `admin_profiles` via l’éditeur SQL :

```sql
insert into public.admin_profiles(id,role) values ('UUID_DE_L_UTILISATEUR','admin');
```

Aucune inscription administrateur publique n’existe. Vérifier l’accès à `/admin/login`, puis `/admin`.

## Déploiement Netlify

Configurer le projet sur Netlify avec `npm run build` et le plugin Next.js. Définir `AI_HORIZON_STORAGE=netlify`, `NEXT_PUBLIC_SITE_URL` et les variables administrateur décrites ci-dessous. Vérifier les parcours en ligne et faire réviser le contenu juridique avant lancement commercial.

## Statut de la V1

Le contenu public initial est défini dans `lib/data.ts`. Une fois Supabase configuré, le catalogue et les sessions publiques proviennent des données publiées en base. Les réponses des formulaires passent par des routes serveur validées ; les tables personnelles ne sont jamais ouvertes en lecture anonyme. Le tableau de bord Supabase exige un compte Auth avec profil administrateur. Les dates de session ne sont pas inventées.

## Vérifications

`npm run typecheck`, `npm run build`. Les vérifications visuelles et le rapport de tests sont dans `docs/TESTING.md`.

## Photographie

La photographie de la page d’accueil est une image de stock provenant d’[Unsplash](https://unsplash.com/photos/people-sitting-near-table-with-laptop-1556761175-b413da4baf72), utilisée selon la [licence Unsplash](https://unsplash.com/license). Elle ne représente pas des participants d’AI Horizon.

## Base locale et administration

L’aperçu local enregistre les diagnostics, contacts, préinscriptions et demandes d’organisations dans SQLite sans Supabase. Définir `AI_HORIZON_LOCAL_DATABASE=1` dans `.env.local` puis redémarrer le serveur. Les réponses sont stockées dans `.data/ai-horizon.sqlite`, hors du dossier public et ignoré par Git. Les coordonnées du diagnostic ne sont conservées que si la personne coche le consentement et fournit un nom et un email. Le tableau local se trouve à `/admin` et nécessite une connexion.

Pour créer ou réinitialiser le compte administrateur local, définir temporairement `AI_HORIZON_ADMIN_INITIAL_PASSWORD` dans l’environnement du processus et exécuter `npm run admin:setup`. Le script hache le mot de passe dans SQLite et génère un secret de session dans `.env.local`. Ne pas placer le mot de passe dans un fichier suivi par Git. Le nom d’utilisateur par défaut est `admin`. La session dure huit heures.

Le mode SQLite est désactivé automatiquement sur Netlify. Le site en ligne utilise Netlify Blobs lorsque `AI_HORIZON_STORAGE=netlify`. Les données SQLite ne sont pas synchronisées avec Netlify Blobs ni Supabase.

## Hébergement Netlify

Le site Netlify peut utiliser des stores Netlify Blobs privés pour les diagnostics, messages, préinscriptions et demandes d’organisations. Définir `AI_HORIZON_STORAGE=netlify`, `NEXT_PUBLIC_SITE_URL`, puis les quatre variables administrateur `AI_HORIZON_ADMIN_USERNAME`, `AI_HORIZON_ADMIN_PASSWORD_HASH`, `AI_HORIZON_ADMIN_PASSWORD_SALT` et `AI_HORIZON_ADMIN_SESSION_SECRET` dans les variables d’environnement Netlify. Les trois dernières doivent rester secrètes. Les stores sont propres au site et survivent aux déploiements. Le tableau `/admin` exige une session signée côté serveur.

Netlify Blobs convient au faible volume initial des demandes. Le schéma Supabase reste disponible pour une migration vers la base relationnelle prévue, mais les données Netlify Blobs ne sont pas automatiquement synchronisées avec Supabase.

## Alhorizon Live

Le mode local d’Alhorizon Live comprend le tableau de bord formateur, les quiz, neuf formats de question, la modération, les séances, les scores, les analyses et les exports CSV, XLSX et PDF. Un adaptateur Supabase est présent pour la base partagée et Realtime ; il n’a pas encore été vérifié en staging. Voir [docs/LIVE.md](docs/LIVE.md) pour la configuration et [l’état de livraison](docs/ALHORIZON_LIVE_RELEASE.md) avant tout déploiement.

### PDF et quiz dans une classe privée

Depuis `/admin/live`, créer ou modifier un cours, importer un PDF (3 Mo / 100 pages), ajouter une activité « Présentation PDF » et une activité « Quiz ou sondage » en sélectionnant un quiz publié. Une classe conserve sa propre copie du cours et des quiz. Les participants restent dans la même interface et conservent leur identité.

Les pages PDF sont servies après autorisation, avec suivi du formateur ou exploration des pages publiées. Le stockage partagé PostgreSQL, Realtime et Storage est activé avec la configuration Supabase ; voir [le guide exact Supabase et Netlify](docs/SUPABASE_CLASSROOM_SETUP.md). Cette configuration hébergée reste à vérifier en staging.

Vérifications : `npm run test:classroom`, `ALHORIZON_TEST_BROWSER=webkit node scripts/test-classroom-media.mjs`, `bash scripts/test-classroom-migration.sh` (après build ; PostgreSQL local requis pour la migration).
