# Rapport de vérification V1 — 5 décembre 2026

## Réussis

- TypeScript strict : `npm run typecheck`.
- ESLint : `npm run lint`, aucune erreur ni avertissement après corrections.
- Build de production Next.js 16.5.0 : `npm run build`.
- Audit npm : 0 vulnérabilité après mise à jour.
- Navigation et rendu : accueil, catalogue, fiche formation, diagnostic, préinscription, entreprises et administration à 1440, 1024, 768 et 390 px. 28 captures dans `screenshots/`, aucune réponse HTTP >= 400 ni débordement horizontal.
- Catalogue : filtre de durée « 6 heures » renvoie deux formations.
- Diagnostic : chemin complet jusqu’à la recommandation affichée.
- Préinscription : les champs obligatoires empêchent un envoi vide.
- Mobile : menu accessible, CTA d’en-tête masqué à 390 px, aucun débordement.
- Sans base configurée : la route de contact retourne 503 avec un message explicite. Avec SQLite activé, les demandes sont enregistrées localement.

## Non exécutés faute de configuration externe

- Authentification d’un administrateur réel et vérification RLS contre un projet Supabase connecté.
- Persistance des formulaires avec des données réelles et contrôles administratifs sur un projet Supabase connecté.
- Mesures Lighthouse réelles.

## Limitations connues à traiter avant lancement

- Les formations et sessions publiées proviennent de Supabase lorsque configuré. Le mode local utilise les propositions du code. Le choix de formation dans le formulaire de préinscription utilise encore la liste initiale du code.
- Le tableau d’administration permet de voir les données, changer le statut des leads, ajouter des notes, exporter les leads et publier ou dépublier les cours. La création et l’édition des cours ainsi que la création et le changement de statut des sessions sont disponibles. L’édition complète des sessions, l’historique de contact, les filtres avancés, les agrégations détaillées et les paramètres éditables restent à implémenter.
- La politique de confidentialité et les mentions légales nécessitent une revue juridique et les informations réelles de l’exploitant.
- Une protection renforcée contre les envois automatisés et des tests d’intégration avec Supabase sont recommandés avant ouverture publique.
- L’image de stock doit être validée par le propriétaire du projet pour la publication.

## Vérification supplémentaire — base locale et administration

- Mode SQLite explicite activé dans `.env.local` ; fichier privé `.data/ai-horizon.sqlite` ignoré par Git.
- `POST /api/diagnostic` : HTTP 200, recommandation recalculée côté serveur et réponse enregistrée en base.
- Interface : message « Votre diagnostic a été enregistré » affiché après soumission.
- Vérification SQL : deux diagnostics de test présents, aucune fiche contact créée sans consentement ; les deux lignes de test ont été supprimées après vérification.
- Le build, TypeScript et ESLint passent après cette modification.

- Connexion administrateur locale : accès refusé sans session (API 403), connexion réussie avec le compte configuré, puis déconnexion vérifiée.
- Contact, préinscription et demande d’organisation : réponses enregistrées dans SQLite ; un doublon récent renvoie 409.
- Tableau local : affichage des demandes, accès au détail et déclenchement de l’export CSV vérifiés. Les données de test ont été supprimées.

## Vérification Netlify Blobs (brouillon)

- Formulaire de contact : HTTP 200 et stockage dans Netlify Blobs, puis suppression du test.
- Diagnostic : HTTP 200, recommandation serveur correcte, puis suppression du test.
- Administration : accès non connecté limité à la page de connexion ; connexion avec session signée et affichage du tableau vérifiés.
- Le stockage est persistant entre les déploiements et n’utilise pas le fichier SQLite local.

## Vérification Netlify du tableau administrateur

- Déploiement brouillon : formulaire de contact et diagnostic enregistrés dans Netlify Blobs (HTTP 200).
- Accès administrateur refusé sans connexion ; API privée renvoie HTTP 403 sans session.
- Connexion, lecture d’une demande, changement de statut, ajout d’une note et suppression de la demande vérifiés dans le navigateur.
- Données de test supprimées après vérification.

## Vérification du site public Netlify

- Publication depuis `main` : commit `00a5adf` observé sur `https://alhorizon.netlify.app`.
- `/admin` : accès anonyme limité à la connexion, API privée HTTP 403 sans session.
- Connexion administrateur en ligne, enregistrement d’un message de contact, lecture, changement de statut et suppression du test : réussis.
- `robots.txt` autorise le site public et exclut `/admin` ; l’en-tête `X-Robots-Tag` de `/admin` indique `noindex, nofollow`.
- Aucun test Lighthouse ni test de Supabase connecté exécuté.

## Accès direct au contact

- Bandeau téléphonique et email, page Contact et pied de page vérifiés à 390, 768 et 1440 px.
- Liens d’appel `tel:+212661107656`, email et WhatsApp `https://wa.me/212661107656` vérifiés sur l’accueil, le catalogue, le diagnostic et la page Contact.
- Bouton WhatsApp flottant présent sur toutes ces routes, sans débordement horizontal.
