# Atelier de découverte de l’IA

## Séance pilote de décembre 2026

Public : six adultes débutants. Langue : français. Durée indicative : 60 à 75 minutes, à adapter aux échanges.

1. Accueil et connexion (5 minutes). Le QR de la classe ouvre un formulaire avec uniquement le prénom ou un pseudonyme. Garder cet onglet ouvert.
2. Comprendre l’IA (15 à 20 minutes). Présentation PDF 1, puis quiz 1.
3. Écrire une demande utile (20 minutes). Présentation PDF 2, puis quiz 2 et essai d’une demande fictive.
4. Vérifier et se protéger (15 à 20 minutes). Présentation PDF 3, puis quiz 3.
5. Questions et conclusion (5 à 10 minutes).

Les trois quiz comportent cinq questions chacun. Ils utilisent les neuf formats disponibles (choix simple, choix multiple, vrai/faux, sondage, nuage de mots, texte libre, classement, nombre, échelle). Les questions restent ouvertes trois minutes ; le classement et le texte libre laissent cinq minutes. Le formateur peut révéler les résultats dès que le groupe est prêt. Aucun bonus de vitesse. Les questions avec correction valent 100 points ; les sondages, textes et ressentis ne sont pas notés. Score maximal : 1 100 points.

## Animation

- Connexion formateur : `/admin/login?next=/admin/live`.
- Choisir « Premiers pas avec l’IA - atelier découverte », puis « Démarrer une classe ». Une classe vide peut aussi avoir été préparée pour cette séance.
- Afficher le QR, ouvrir le projecteur sur l’écran du groupe et attendre les six connexions avant « Commencer ».
- La chronologie est horizontale. « Activité suivante » passe au support ou quiz suivant ; verrouiller ou révéler une question active avant de quitter un quiz.
- Pendant un PDF : les pages suivent les commandes du formateur. Sur téléphone, « + Agrandir » permet de zoomer et de faire glisser la page. L’exploration facultative reste limitée aux pages déjà publiées.
- Pour chaque quiz : « Lancer le quiz », attendre les réponses, « Révéler les résultats », expliquer, puis « Question suivante ».
- Les textes libres et mots doivent être approuvés avant leur publication. Les questions des apprenants passent également par la validation du formateur.
- Une pause fige le temps restant. « Reprendre » relance la séance.
- En cas de coupure réseau : revenir au même onglet. Les réponses et l’identité sont conservées avec le cookie de ce navigateur. Ne pas effacer les données du navigateur.
- « Terminer » ferme la séance. Pour un autre groupe, créer une nouvelle classe à partir du même cours.

L’invitation est valable 24 heures. Si le QR n’apparaît pas après réouverture sur un autre onglet, régénérer l’invitation dans la classe ; les participants déjà connectés restent présents.

## Ressources

Source : `content/ai-basics-workshop.json`. Générateur : `scripts/build-ai-workshop.py` (ReportLab et polices Arial macOS). Les trois PDF privés utilisés en classe sont aussi disponibles sous `output/pdf/`. La version complète de quinze pages est `alhorizon-premiers-pas-ia.pdf`.

`scripts/prepare-ai-workshop.mjs` utilise les identifiants réels conservés uniquement dans `.data/release-admin.json`, charge les supports et les quiz via les API authentifiées, puis réalise une répétition de six navigateurs indépendants. Il termine sa classe d’essai et crée une salle d’attente vierge. Son manifeste privé est `.data/workshop-online.json` ; ne pas committer ces deux fichiers.

## Périmètre

La préparation porte sur les fonctions de classe existantes : PDF privé, pages synchronisées, neuf formats de quiz, score serveur, modération, invitations, projecteur, pause, reconnexion et fin. Les fonctions de génération IA de quiz nécessitent une clé fournisseur configurée ; les quiz de cet atelier sont déjà rédigés et n’en dépendent pas. L’import PPTX direct, une traduction intégrale et un rapport de présence Classroom exportable ne font pas partie de cette livraison. Le fichier doit être converti en PDF avant import.

Les tests automatisés sur téléphone simulé ne remplacent pas un essai sur les six téléphones physiques et leur réseau réel.

## Vérification hébergée du 25 décembre 2026

Connexion réelle avec le nouveau mot de passe vérifiée. Les trois quiz sont publiés, les trois PDF privés importés et le cours de neuf activités enregistré sur le site en ligne. Une répétition avec six navigateurs indépendants a enregistré 90 réponses sur les neuf formats et reçu 954 notifications Realtime. Les permissions PDF par page, la synchronisation projecteur/mobile, le rafraîchissement, la pause/reprise, les doublons, les réponses cachées, la modération, la rotation du lien et la clôture passent. La classe de répétition est terminée ; une salle d’attente distincte et vide est préparée. Aucun test avec six téléphones physiques n’a été effectué.

Contrôle final de l’interface en ligne : connexion par formulaire avec le nouveau mot de passe, lancement de cours, QR, zoom PDF et défilement contenu, activité suivante, mise au point et défilement automatiques sur la nouvelle question, réponse et correction. Le parcours passe dans Chromium et WebKit aux largeurs 375 et 390 px. Le build Netlify exécute maintenant ESLint avant la compilation et le contrôle TypeScript.
