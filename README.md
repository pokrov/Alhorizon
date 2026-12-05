# AI Horizon

Site Next.js 15 pour la formation pratique en intelligence artificielle à Oujda. Français en V1. Les routes et le contenu sont séparés pour faciliter une future localisation arabe (RTL) et anglaise.

## Démarrage

```bash
npm install
cp .env.example .env.local
npm run dev
```

Ouvrir http://localhost:3000. Sans Supabase, les pages et le diagnostic restent prévisualisables. Les formulaires affichent explicitement une erreur 503 et n’enregistrent rien.

## Supabase

Créer un projet Supabase, puis exécuter `supabase/migrations/001_initial.sql` dans l’éditeur SQL. `supabase/seed.sql` contient des formations de développement et ne doit pas être exécuté automatiquement en production. Renseigner les variables de `.env.local`. La clé `SUPABASE_SERVICE_ROLE_KEY` est strictement côté serveur ; ne jamais lui donner le préfixe `NEXT_PUBLIC_`.

Créer le premier administrateur dans Supabase Authentication, puis insérer manuellement son UUID dans `admin_profiles` via l’éditeur SQL :

```sql
insert into public.admin_profiles(id,role) values ('UUID_DE_L_UTILISATEUR','admin');
```

Aucune inscription administrateur publique n’existe. Vérifier l’accès à `/admin/login`, puis `/admin`.

## Déploiement Netlify

Configurer le projet sur Netlify avec `npm run build` et le plugin Next.js. Définir les quatre variables du fichier `.env.example`, dont l’URL publique définit les URL canoniques et le sitemap. Ne publier qu’après validation du contenu juridique, des coordonnées, des photographies et des parcours complets en environnement connecté.

## Statut de la V1

Le contenu public initial est défini dans `lib/data.ts`. Une fois Supabase configuré, le catalogue et les sessions publiques proviennent des données publiées en base. Les réponses des formulaires passent par des routes serveur validées ; les tables personnelles ne sont jamais ouvertes en lecture anonyme. Le tableau de bord exige un compte Auth avec profil administrateur. Les dates de session ne sont pas inventées.

## Vérifications

`npm run typecheck`, `npm run build`. Les vérifications visuelles et le rapport de tests sont dans `docs/TESTING.md`.

## Photographie

La photographie de la page d’accueil est une image de stock provenant d’[Unsplash](https://unsplash.com/photos/people-sitting-near-table-with-laptop-1556761175-b413da4baf72), utilisée selon la [licence Unsplash](https://unsplash.com/license). Elle ne représente pas des participants d’AI Horizon.

## Base locale du diagnostic

L’aperçu local peut enregistrer les diagnostics dans SQLite sans Supabase. Définir `AI_HORIZON_LOCAL_DATABASE=1` dans `.env.local` puis redémarrer le serveur. Les réponses sont stockées dans `.data/ai-horizon.sqlite`, hors du dossier public et ignoré par Git. Les coordonnées ne sont conservées que si la personne coche le consentement et fournit un nom et un email. Aucun tableau d’administration local n’expose ces données.

Ce mode est désactivé automatiquement sur Netlify. Pour un déploiement réel, configurer Supabase et appliquer la migration SQL. La base locale n’est pas synchronisée avec Supabase ; ne pas l’utiliser comme stockage de production.
