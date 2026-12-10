# Débloquer Classroom sur Netlify

## Ce qui est prêt et ce qui reste à vérifier

Le code sait maintenant stocker les classes dans PostgreSQL, conserver les PDF dans un bucket privé Supabase et synchroniser les écrans avec Broadcast. En local, SQLite et les fichiers privés continuent de fonctionner. Les trois variables Supabase activent automatiquement l’adaptateur partagé. Aucun projet Supabase hébergé n’a été configuré ou testé dans cette session : la validation staging reste obligatoire.

L’authentification par identifiant/mot de passe Netlify existante est conservée, même quand Supabase est activé. Son administrateur est associé à l’unique ligne `admin_profiles` du projet Supabase pour la propriété des quiz. Aucun participant n’utilise Supabase Auth. Le service refuse cette association s’il trouve zéro ou plusieurs profils administrateur ; il ne choisit pas arbitrairement un compte.

## 1. Créer ou choisir le projet Supabase

Dans le Dashboard Supabase, choisir le projet qui appartiendra à Alhorizon (un projet staging distinct est recommandé pour les premiers essais). Conserver son mot de passe PostgreSQL dans votre gestionnaire de mots de passe. Ne pas le coller dans le chat ni dans Git.

Dans Settings / API ou Connect, relever :

- Project URL : `https://<reference-projet>.supabase.co`
- Clé client `anon` pour `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Clé serveur `service_role` pour `SUPABASE_SERVICE_ROLE_KEY`.

Ces noms correspondent au client actuellement installé. Supabase fait évoluer ses clés ; utiliser les clés compatibles proposées dans la section des clés historiques si nécessaire. La clé serveur ne doit jamais être préfixée `NEXT_PUBLIC_`, ni apparaître dans un QR, un fichier public ou Git.

## 2. Appliquer les migrations, dans cet ordre

Faire une sauvegarde si le projet contient déjà des données. Dans SQL Editor, exécuter les fichiers du dépôt, une seule fois pour 001 et 002 :

1. `supabase/migrations/001_initial.sql`
2. `supabase/migrations/002_alhorizon_live.sql`
3. `supabase/migrations/003_classroom.sql`
4. `supabase/migrations/004_explicit_api_grants.sql`

Sur un projet où 001/002 ont déjà été appliquées, ne pas les rejouer : appliquer uniquement les migrations manquantes. La migration 003 est additive et peut être rejouée. Elle ne supprime ni comptes, ni quiz, ni séances. Ne pas réinitialiser le projet.

003 crée :

- `public.classroom_records` : cours, état de classe, réponses, métadonnées PDF ; états JSON versionnés.
- `public.classroom_compare_swap` : mise à jour atomique conditionnée à la révision pour éviter les réponses perdues lors de requêtes simultanées. Les opérations en conflit sont relues et réessayées côté serveur.
- Le bucket **privé** `classroom-materials`, limité à `application/pdf`, 3 145 728 octets.

L’état complet d’une classe est un agrégat versionné ; la capacité hébergée doit être mesurée en staging, surtout pour les longues séances de 100 participants. Les tests locaux de concurrence ne constituent pas une mesure Supabase.

## 3. Associer votre administrateur unique

Dans Authentication / Users, réutiliser votre utilisateur administrateur existant s’il existe. Sinon créer manuellement un utilisateur correspondant à vous (pas un compte participant). Relever son UUID. Aucune inscription publique n’est nécessaire. Désactiver « Allow new users to sign up » dans les réglages Auth si disponible.

Dans SQL Editor, remplacer uniquement l’UUID dans :

```sql
insert into public.admin_profiles(id, role)
values ('VOTRE-UUID-AUTH', 'admin')
on conflict (id) do nothing;

select id, role from public.admin_profiles;
```

Le résultat attendu est **une seule ligne**, votre profil. Si plusieurs lignes existent, examiner les comptes avant toute action : ne pas supprimer d’utilisateurs pour faire passer un contrôle.

La connexion Netlify existante reste le moyen normal de connexion. Le compte Auth sert de propriétaire PostgreSQL pour les quiz. Si l’on utilise volontairement la connexion Supabase plutôt que le mode mot de passe Netlify, configurer Site URL sur l’origine HTTPS et limiter les Redirect URLs aux origines effectivement utilisées.

## 4. Vérifier Storage et les droits

Dans Storage, vérifier que `classroom-materials` existe et que **Public bucket est désactivé**. Ne pas créer de politique donnant un accès libre aux rôles `anon` ou `authenticated` sur ce bucket.

Le navigateur demande les PDF aux routes Next.js. Le serveur vérifie le cookie de classe, l’activité courante, la page publiée et le droit de téléchargement, puis lit l’objet avec la clé serveur. En mode suivi, seule la page active est servie ; en exploration, seules les pages déjà atteintes sont accessibles. Le téléchargement complet nécessite l’option explicite de l’activité. Après changement d’activité, pause ou fin de séance, l’accès participant au PDF est refusé.

Le PDF est rendu par PDF.js sur mobile et projecteur. Les fichiers chiffrés, invalides, de plus de 100 pages ou dépassant 3 Mo sont rejetés. Les pièces jointes et actions PDF sont retirées. PPTX : exporter en PDF avant l’import. Une consultation déjà reçue peut toujours être copiée ou photographiée.

## 5. Vérifier Realtime

Dans les réglages Realtime, laisser le service actif et autoriser les canaux publics Broadcast (les participants n’ont pas de compte Auth). Aucun abonnement Postgres Changes et aucune publication des tables privées ne sont nécessaires.

Canal : `classroom:<UUID de séance>`, événement : `update`. La charge ne contient qu’un numéro de révision, jamais les réponses, supports, identités ou invitations. Chaque écran relit ensuite son état via les routes authentifiées. Un message Broadcast n’autorise aucune action. Les reconnexions et les événements manqués sont récupérés par une relecture périodique. Les clés service role restent exclusivement sur le serveur.

## 6. Configurer Netlify

Site existant : `alhorizon`, ID `6309c3a0-b1be-4ef6-b918-a2bf10d76d75`.

Dans Project configuration / Environment variables, ajouter pour le contexte de staging utilisé (Deploy Previews ou Branch deploys), puis pour Production après validation :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase de ce contexte |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé client du même projet |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé serveur du même projet, secret serveur |
| `NEXT_PUBLIC_SITE_URL` | Origine HTTPS effective du site de ce contexte |
| `AI_HORIZON_STORAGE` | `netlify`, conserver la valeur existante |
| `AI_HORIZON_ADMIN_USERNAME` | Conserver l’identifiant existant |
| `AI_HORIZON_ADMIN_PASSWORD_HASH` | Conserver le hash existant |
| `AI_HORIZON_ADMIN_PASSWORD_SALT` | Conserver le sel existant |
| `AI_HORIZON_ADMIN_SESSION_SECRET` | Conserver le secret existant |
| `AI_HORIZON_LOCAL_DATABASE` | `0` ou absent sur Netlify |

Les variables `NEXT_PUBLIC_` doivent être disponibles à la compilation. Les clés serveur et variables d’authentification doivent être disponibles aux fonctions. Relancer un build après leur ajout. Ne pas importer `.env.local` dans Git.

Build : `npm run build`, publish : `.next`, intégration `@netlify/plugin-nextjs` déjà dans `netlify.toml`. Le worker PDF.js est inclus dans `public/vendor/pdfjs` ; il doit être servi en HTTPS par le même site.

Les variables AI restent optionnelles : `OPENAI_API_KEY`, `ALHORIZON_AI_MODEL`. Elles ne bloquent pas cours, PDF ou quiz.

## 7. Préserver les données locales avant de changer de stockage

La configuration Supabase ne copie pas automatiquement la base SQLite locale. En local, la lecture des anciennes tables Classroom les importe progressivement dans les nouveaux enregistrements sans les supprimer. Pour déplacer les données sur Supabase, utiliser le script d’import fourni après sauvegarde de `.data`, avec une connexion réseau au bon projet :

```bash
# Sans réseau : inspecter seulement les quantités à déplacer.
node --env-file=.env.local scripts/import-classroom-supabase.mjs

# Après sauvegarde : .env.supabase.local contient URL + service_role du projet cible.
# Ce fichier est ignoré par Git. Ne pas y modifier les variables d’administration Netlify.
node --env-file=.env.local --env-file=.env.supabase.local scripts/import-classroom-supabase.mjs --apply
```

Le mode `--apply` n’a pas été exécuté, faute d’identifiants Supabase. Il copie aussi la bibliothèque des quiz et leur historique. Il insère uniquement les éléments absents et s’arrête en cas d’erreur ; ne pas écraser une base existante avec un export improvisé. Les fichiers PDF doivent être transférés avec leurs métadonnées.

## 8. Validation staging puis téléphone

Sur le déploiement HTTPS :

1. Ouvrir `/admin/live`, se connecter avec l’identifiant administrateur existant.
2. Créer/publier un quiz dans la bibliothèque.
3. Créer un cours : importer un PDF, ajouter une activité PDF, puis une activité Quiz en sélectionnant le quiz publié.
4. Démarrer la classe. Ouvrir le projecteur et l’invitation dans un autre navigateur.
5. Scanner le QR avec le téléphone en **données mobiles**, entrer un prénom et rejoindre.
6. Commencer la classe ; changer de page. Vérifier ordinateur, téléphone et projecteur.
7. Autoriser l’exploration, puis revenir au suivi ; rafraîchir le téléphone.
8. Passer au quiz, lancer la question, répondre, verrouiller et révéler ; vérifier score et sondage.
9. Vérifier qu’une page future et un téléchargement non autorisé renvoient 403, et qu’un participant ne peut pas piloter la classe.
10. Terminer, rafraîchir, vérifier l’état enregistré et examiner les logs Netlify/Supabase.

Un QR contenant `localhost` n’est pas un test en ligne. L’URL du QR est construite avec l’origine réelle du navigateur administrateur ; vérifier qu’elle est bien l’URL HTTPS du déploiement.

## Références officielles

- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/realtime/broadcast


## Projet configuré

Le projet Alhorizon créé dans l’organisation du propriétaire est `slfgksxaumxlfivkfram`, en région Ireland / eu-west-1. Les schémas 001/002/003 et les droits explicites de 004 ont été appliqués dans SQL Editor. Le bucket classroom-materials est privé. Un unique profil propriétaire a été associé à l’identité de l’administrateur Netlify ; l’identité Auth de propriété ne permet pas une connexion Supabase autonome (pas de nouveau mot de passe, connexion désactivée). La connexion existante du site reste utilisée. Les variables de connexion ont été ajoutées au site Netlify existant ; aucune valeur secrète n’est enregistrée dans Git.

Les migrations ont été appliquées par SQL Editor ; le panneau « Last migration » peut rester vide, car il ne suit pas automatiquement les requêtes manuelles. Vérifier les tables et fonctions avant de rejouer 001/002.
