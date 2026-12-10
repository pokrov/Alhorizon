# Alhorizon Live

Alhorizon Live reste dans le projet Next.js existant : `/live` pour rejoindre et `/dashboard/live` pour l’espace formateur. Voir [l’état de livraison](ALHORIZON_LIVE_RELEASE.md) pour les fonctionnalités et les limites.

## Mode local

Configurer `AI_HORIZON_LOCAL_DATABASE=1` et `AI_HORIZON_LOCAL_SESSION_SECRET` dans `.env.local`, créer un compte avec `npm run admin:setup`, puis lancer `npm run dev`. L’espace formateur utilise la connexion Administration locale. Les participants rejoignent par code ou QR ; un cookie HTTP-only restaure leur identité. SQLite persiste les séances et SSE signale les mises à jour.

## Mode Supabase et Netlify

Configurer les trois variables Supabase de `.env.example` et appliquer `supabase/migrations/001_initial.sql`, puis `002_alhorizon_live.sql`. Dès que les trois variables existent, Live utilise PostgreSQL et Supabase Realtime. Les formateurs doivent avoir Supabase Auth et un profil administrateur ou une adhésion `live_memberships`. La clé service role reste côté serveur. Les fonctions SQL effectuent les changements d’état et réponses en transaction ; Broadcast signale aux clients de relire l’état persistant. Ce mode est implémenté, mais pas vérifié sur un projet hébergé.

Ne pas activer SQLite sur Netlify. Créer un environnement de staging, vérifier Auth/RLS, Realtime, fonctions SQL, exports et charge avant production. Prévoir surveillance des erreurs et sauvegardes PostgreSQL.

## Vérification

Exécuter `npm run build`, `npm run lint`, `npm run test:live`, `node scripts/test-live-browser.mjs`, `bash scripts/test-live-migration.sh` et `node scripts/load-live-local.mjs`. Les tests HTTP/navigateur créent une base SQLite temporaire ; le test de migration requiert PostgreSQL local. La charge locale ne valide pas la pile Netlify/Supabase.


Pour les classes privées, PDF synchronisés et quiz dans la chronologie, utiliser désormais `/admin/live`. La configuration complète et l’association à l’administrateur unique sont documentées dans [SUPABASE_CLASSROOM_SETUP.md](SUPABASE_CLASSROOM_SETUP.md). Les anciennes adhésions d’organisation ne donnent plus accès à Live.
