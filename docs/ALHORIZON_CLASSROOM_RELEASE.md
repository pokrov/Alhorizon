# Alhorizon Classroom — suivi de refonte

La nouvelle vision remplace la feuille de route SaaS précédente : un administrateur existant, des cours réutilisables et des classes accessibles par invitation. Aucun compte participant ni inscription formateur n’a été ajouté. Les anciens quiz et résultats sont conservés.

État global : refonte partielle, locale ; pas de validation production. Les fonctions absentes ci-dessous restent nécessaires à l’acceptation finale.

| Exigence | État | Limite |
|---|---|---|
| Retirer Live de la navigation publique | Implémenté | Pages historiques conservées pour compatibilité |
| Interface privée sans en-tête, pied de page et WhatsApp publics | Implémenté | Routes class, present, admin/live et anciennes routes Live |
| Noindex et no-referrer sur les pages privées | Implémenté | Sitemap public ne contient pas de route de classe |
| Authentification administrateur existante | Implémenté | Memberships d’organisation ne confèrent plus le rôle Live ; aucun compte supprimé |
| Création de cours et chronologie texte/liens/discussion | Implémenté | Édition, duplication et archivage de cours absents |
| Invitation aléatoire, expiration, rotation et fermeture | Implémenté | Token de 256 bits, hash en base, durée 24 heures |
| Identité participant séparée et reconnexion | Implémenté | Cookie HTTP-only, pas de compte ; mode anonyme absent |
| Cycle lobby/live/paused/completed | Implémenté | scheduled/archive absents |
| Affichage synchronisé de l’activité | Implémenté localement | Lecture périodique toutes les 2 secondes ; pas de Realtime distribué pour les nouvelles classes |
| Q&A modérée | Implémenté partiellement | Questions, publication et statut répondu ; votes, masquage et épinglage absents |
| Persistance et événements de classe | Implémenté localement | SQLite, distinct des quiz historiques ; pas encore de migration PostgreSQL Classroom |
| PDF, images, conversion PPTX, stockage privé | Non implémenté | Ne pas uploader de documents restreints dans un stockage public |
| Slides synchronisées, exploration libre, projecteur Classroom | Non implémenté | Ancien projecteur quiz conservé |
| Neuf formats intégrés à la chronologie Classroom | Non implémenté | Fonctionnent uniquement dans le module quiz historique |
| Réactions et contrôles de compréhension | Non implémenté | — |
| Présences et exports Classroom | Non implémenté | Horodatages join/last_seen enregistrés, sans rapport de présence |
| Alhorizon AI pour préparation et analyse de cours | Non implémenté | Générateur de quiz précédent conservé ; clés absentes |
| Traduction complète FR/AR/EN | Non implémenté | Interface française ; contenu de cours avec langue enregistrée |
| Production Supabase/Storage/Realtime, monitoring, backups | Bloqué et incomplet | Identifiants externes absents ; adaptateur Classroom à réaliser |
| Staging et charge hébergée | Bloqué | Aucun staging configuré |

## Vérifications

La compilation et lint doivent être exécutés après les changements. `node scripts/test-classroom-browser.mjs` teste sur une base jetable : login administrateur, cours, QR, participant mobile, contenu synchronisé, reconnexion, Q&A modérée, pause/reprise, refus de contrôle non autorisé, rotation d’invitation et absence de liens publics. Exécuté avec succès : tous ces scénarios passent. Build et lint réussissent également. Aucun test de production effectué.

Les anciens tests de quiz ne constituent pas une validation de l’intégration des quiz dans une classe. Le scénario final PDF + slides + poll + quiz + Q&A + ressources + rapports n’est pas réalisé.

## Accès local

Ouvrir `/admin/live` avec le compte administrateur existant. Créer un cours, ajouter au moins une activité, enregistrer puis démarrer une classe. Le QR ouvre directement `/class/[token]`. Fermer les invitations empêche les nouvelles entrées ; les participants déjà connectés peuvent continuer et se reconnecter dans le même onglet. Une rotation révoque l’ancien QR sans révoquer leurs cookies.


## Design et audit du déploiement

Interface privée affinée avec sidebar et composants cohérents. Édition des cours ajoutée ; les nouvelles séances figent un instantané du cours. Projecteur authentifié `/present/[id]`, questions approuvées seulement, commande plein écran.

Tests réussis : lint, build Webpack, parcours navigateur Classroom avec édition et largeurs 375/390, projecteur, reconnexion, Q&A et rotation ; régression API quiz. Turbopack a été interrompu après absence de progression ; Webpack a réussi.

Netlify CLI connecté au site existant `alhorizon` (`6309c3a0-b1be-4ef6-b918-a2bf10d76d75`), URL `https://alhorizon.netlify.app`. Variables administrateur, stockage Netlify et URL présentes en production. Variables Supabase absentes : NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.

Déploiement bloqué : nouvelles classes encore SQLite ; adaptateur PostgreSQL/Storage/Reatime Classroom, PDF/slides et quiz dans la chronologie restent à terminer avant staging. Aucun test hébergé ni téléphone physique. Le QR localhost ne fonctionne pas sur données mobiles.


## Mise à jour : PDF, slides et quiz dans Classroom

Cette section remplace les limites correspondantes des bilans précédents.

| Fonction | État actuel | Vérification |
|---|---|---|
| Import PDF privé, 3 Mo / 100 pages | Implémenté | Navigateur Chromium, rendu visuel mobile et projecteur |
| Pages synchronisées, suivi, exploration des pages publiées | Implémenté | Navigateur, rafraîchissement et retour au suivi |
| Autorisation serveur par page et téléchargement explicite | Implémenté | 403 sur page future, téléchargement interdit et support masqué après changement d’activité/fin |
| Quiz existants dans la même chronologie et avec la même identité | Implémenté | Quiz et sondage en navigateur ; neuf formats par API Classroom |
| Score serveur, échéance, doublons, correction et modération | Implémenté | API, navigateur et tests de régression historiques |
| Stockage Classroom partagé PostgreSQL | Implémenté, non testé en ligne | Migration 003 et contrôle de révision testés sur PostgreSQL local |
| Storage privé Supabase | Implémenté, non testé en ligne | Configuration bucket testée localement ; lecture/écriture hébergée non vérifiée |
| Realtime Broadcast + récupération des événements manqués | Implémenté, non testé en ligne | Relecture locale vérifiée ; service Supabase hébergé absent |
| Conservation des anciens cours/séances SQLite | Import local à la lecture | Tables sources laissées intactes ; script d’import Supabase fourni, pas exécuté en écriture |
| Connexion administrateur Netlify existante après activation Supabase | Préservée dans le code | Association à l’unique profil admin ; chemin hébergé à vérifier en staging |

Tests exécutés : `npm run build`, `npm run lint`, `npm run test:classroom`, `npm run test:live`, `bash scripts/test-classroom-migration.sh`, `npm audit --audit-level=moderate`. Ils passent. Le test API Classroom conserve les 100 participants et leurs 100 réponses simultanées en local ; ce n’est pas une mesure de capacité Supabase/Netlify. L’audit npm ne signale aucune vulnérabilité. Le build utilise Webpack.

Le guide exact de configuration est `docs/SUPABASE_CLASSROOM_SETUP.md`. La migration est `supabase/migrations/003_classroom.sql`. Les scripts utilisent des bases temporaires. La migration 003 est testée avec un schéma Storage minimal local, pas avec le service Storage Supabase réel.

Les PDF sont affichés par PDF.js, avec un worker local de la même version. La page projetée ne contient pas les contrôles administrateur ou les bonnes réponses avant révélation. Les quiz sont copiés dans l’instantané de classe au lancement ; les éditions ultérieures du quiz source ne modifient pas la séance en cours.

Limites restantes : PPTX à convertir en PDF avant import ; pas de test sur téléphone physique ni de test hébergé ; traductions complètes, rapports/exports spécifiques Classroom et autres exigences du cahier des charges global ne sont pas tous réalisés. Les anciens exports quiz restent disponibles dans le module historique. Aucun déploiement public dans cette session. Le parcours média passe aussi sous WebKit 27.2 (automatisation, pas un iPhone physique). Les tests supplémentaires vérifient le refus d’import PDF invalide/non administrateur, le téléchargement complet explicitement autorisé, le maintien des permissions de la séance après édition du cours source, la pause/reprise du quiz et l’expiration serveur.


## Diagnostic de la configuration en ligne

Le contexte Production Netlify ne contient toujours aucune des trois variables Supabase. L’API de quiz tentait le stockage SQLite indisponible et affichait une erreur générique. L’espace administrateur affiche désormais une page de configuration explicite, sans faux état « premier cours » ni action de création active. L’API quiz retourne 503 avec un message compréhensible.

Vérifications : build et lint passent ; `node scripts/test-classroom-unconfigured.mjs` passe avec les mêmes modes de stockage que Netlify sans Supabase (test local), ainsi que le parcours de classe local. L’activation du stockage hébergé reste nécessaire ; cette correction ne configure pas Supabase.


## Connexion Supabase hébergée vérifiée

Projet Alhorizon `slfgksxaumxlfivkfram` (Ireland) connecté au site Netlify existant. Migrations 001-003 exécutées dans SQL Editor, droits explicites 004 appliqués, bucket `classroom-materials` privé, profil propriétaire unique associé à la connexion administrateur Netlify existante. Inscriptions Supabase publiques et anonymes désactivées ; Site URL : https://alhorizon.netlify.app.

Les trois variables Supabase sont configurées dans Netlify ; la clé serveur est marquée secrète. Aucun secret n’est versionné. Les clés existantes compatibles avec le client installé sont utilisées ; prévoir leur migration vers les nouvelles clés avant le retrait des clés historiques annoncé par Supabase pour début 2027.

Vérification hébergée effectuée sur le draft `6b1ae43cfacad9beb9c952d2` avec une configuration de session de test propre à ce draft (non destinée à la production). `scripts/test-classroom-hosted.mjs` passe : administrateur, création de quiz/cours, import PDF dans Storage, lecture des pages, suivi administrateur/participant/projecteur, exploration, retour au suivi, rafraîchissement, restriction des pages futures et téléchargements, quiz et sondage, score, doublons, confidentialité des réponses et fin de classe. Douze notifications Realtime reçues. Les pages publiques `/`, `/formations`, `/contact` et `/admin/login` répondent 200. Le parcours utilise Chromium avec tailles mobiles 375/390 ; pas de test sur téléphone physique ni de charge de 100 participants hébergés.

Un premier draft sans build ne livrait pas les scripts Next.js correctement ; il n’a pas été publié. La vérification finale utilise un draft construit par l’intégration Netlify Next.js complète. Le script attend la confirmation du changement d’activité avant de vérifier les permissions, pour éviter un test en course avec la requête de contrôle.

Le script `scripts/test-supabase-schema.sh` vérifie aussi l’ensemble 001-004 sur PostgreSQL local. Les cours de vérification technique créés pendant les tests sont identifiés par leur titre.
