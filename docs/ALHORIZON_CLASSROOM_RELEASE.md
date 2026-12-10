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
