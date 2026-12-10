# Alhorizon Live — état de livraison (10 décembre 2026)

**Non prêt pour la production publique.** Le mode local fonctionne et est testé. L’adaptateur Supabase et sa migration sont implémentés, mais aucun projet Supabase ni environnement Netlify de staging n’a été configuré ou vérifié. Un test local ne valide pas la pile hébergée.

| Exigence | État | Preuve ou limite |
|---|---|---|
| Intégration au site et connexion Administration locale | Testé localement | Build et parcours navigateur depuis `/live` jusqu’au tableau de bord |
| Validation et erreurs structurées | Testé localement | Titre invalide en navigateur et API ; erreurs réseau gérées côté client |
| Tableau de bord, quiz, recherche, filtres, historique | Implémenté | Gestion du cycle de vie ; parcours complet non automatisé |
| Assistant de création, brouillon, aperçu, autosave | Implémenté | Édition et aperçu testés en navigateur ; autosave non vérifiée en navigateur |
| Banque de questions réutilisables | Non implémenté | — |
| Images, contenu riche | Non implémenté | — |
| Choix unique, vrai/faux, sondage | Testé localement | Choix unique en navigateur, trois formats en API |
| Choix multiples, mots, texte, note, classement, nombre | Testé par API locale | Validation, stockage, réponse, score et rapport ; UI de chaque format non testée en navigateur |
| Modération des textes et mots | Testé par API locale | Approbation et filtrage avant publication ; filtre de grossièretés absent |
| Participant mobile et reconnexion | Testé localement | Playwright à 390 px, réponse et rafraîchissement |
| Salle de contrôle, projecteur et QR | Testé partiellement | Parcours navigateur et synchronisation locale ; pause et plein écran absents |
| Analyses, CSV, XLSX, PDF | Testé localement | Données réelles et téléchargements en navigateur ; CSV avancé testé par API |
| Alhorizon AI | Implémenté, bloqué pour test externe | Sortie structurée, quota, révision ; clés absentes, outils d’édition AI et source PDF absents |
| Français, arabe, anglais | Non implémenté | Interface surtout française ; pas de traduction complète |
| Supabase PostgreSQL, RLS, transactions | Migration testée localement | Migration/RPC sur PostgreSQL local ; service hébergé non vérifié |
| Realtime distribué | Implémenté, non vérifié | Broadcast Supabase ; connexion hébergée absente |
| Rôles et isolation d’organisation | Partiel | Tables, RLS, propriété ; interface admin d’organisation absente |
| Charge 10 / 50 / 100 participants | Testé en mode local uniquement | 0 erreur ; ne mesure ni Netlify ni Supabase |
| Surveillance, sauvegarde, reprise | Non implémenté | — |
| Staging Netlify | Bloqué | Site et projet Supabase non fournis |
| Production publique | Bloqué | Approbation et critères de release non remplis |

## Tests exécutés

- `npm run build` et `npm run lint` : réussis.
- `npm run test:live` : cinq questions et dix participants, huit formats avancés, modération, reconnexion, doublons, expiration, rapport et CSV.
- `node scripts/test-live-browser.mjs` : login, validation, quiz, projecteur, mobile, réponses, reconnexion, analyses, téléchargements CSV/XLSX/PDF.
- `bash scripts/test-live-migration.sh` : migration et RPC atomiques sur PostgreSQL local.
- `node scripts/load-live-local.mjs` : 10, 50, 100 participants ; 0 erreur. p95 join : 39 / 56 / 98 ms ; p95 lecture : 15 / 42 / 73 ms ; p95 réponse : 12 / 46 / 73 ms. Un seul processus Next.js et SQLite local, sans réseau distant ni broadcast distribué.
- `npm audit --audit-level=moderate` : aucune vulnérabilité signalée.

## Blocages et prochaines vérifications

Configurer un projet Supabase de staging, appliquer `001_initial.sql` puis `002_alhorizon_live.sql`, et renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Créer des comptes formateurs et membres d’organisation ; vérifier Auth, RLS, RPC et Realtime sur le service hébergé. Fournir un site Netlify de staging et répéter les parcours navigateur et la charge. Configurer `OPENAI_API_KEY` et `ALHORIZON_AI_MODEL` pour tester AI. Compléter les fonctionnalités encore absentes avant release. Ne pas déployer sur le site public sans accord.
