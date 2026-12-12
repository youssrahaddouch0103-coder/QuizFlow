# QuizFlow pour PowerPoint

QuizFlow propose deux compléments. **QuizFlow — Panneau** ouvre l'espace animateur depuis l'onglet **Accueil**. **QuizFlow** s'ajoute à la diapositive depuis **Compléments**.

## Préparer un test

1. Démarrez QuizFlow sur une URL HTTPS accessible depuis PowerPoint. En développement Windows, utilisez le certificat local de confiance décrit dans le [guide Microsoft du projet](../README.md). Pour un test à plusieurs postes, utilisez un serveur HTTPS partagé avec WebSocket sécurisé.
2. Générez les deux manifestes avec `node microsoft/build.mjs`. Fournissez le nom d'hôte HTTPS en argument pour un serveur partagé.
3. Lancez `node microsoft/powerpoint/validate.mjs` pour contrôler les deux fichiers générés avec le validateur Microsoft.
4. Chargez `powerpoint-pane-manifest.xml` et `powerpoint-manifest.xml` depuis `microsoft/out`.
   - [Windows · catalogue de test](https://learn.microsoft.com/office/dev/add-ins/testing/create-a-network-shared-folder-catalog-for-task-pane-and-content-add-ins).
   - [Mac · dossier de test PowerPoint](https://learn.microsoft.com/office/dev/add-ins/testing/sideload-an-office-add-in-on-mac).
   - [PowerPoint Web · Charger mon complément](https://learn.microsoft.com/office/dev/add-ins/testing/sideload-office-add-ins-for-testing), selon les droits de votre compte.
5. Ouvrez une présentation et sélectionnez **Accueil → QuizFlow**. Connectez-vous avec votre compte QuizFlow.

## Associer une activité

1. Choisissez une activité prête dans le panneau et consultez l'aperçu.
2. Cliquez sur **Associer à la diapositive** pour la diapositive sélectionnée. **Créer une diapositive** en prépare une en fin de présentation.
3. Sur cette diapositive, ajoutez le cadre **QuizFlow** depuis **Compléments**. Si le cadre est déjà présent, ouvrez-le directement.
4. Cliquez sur **Confirmer la liaison** dans le cadre et enregistrez le PPTX. L'association concerne une seule diapositive. Le panneau demande une confirmation lorsqu'il remplace une activité déjà associée.

La création de diapositive et l'association depuis le panneau requièrent PowerPointApi 1.5. La sélection directement dans le cadre reste disponible sur les clients qui prennent en charge les paramètres du document. Les sessions démarrent après une action de l'animateur.

## Vérifications

- Ouvrir le panneau via le ruban et confirmer que la connexion web principale fonctionne toujours.
- Associer deux activités différentes à deux diapositives, puis enregistrer et rouvrir le PPTX.
- Réordonner et dupliquer une diapositive, confirmer la liaison de la copie, supprimer la copie et vérifier que l'activité reste disponible.
- Lancer une activité explicitement, rejoindre depuis un téléphone et terminer la session. Vérifier qu'une présentation rouverte ne déclenche aucune nouvelle session.
- Tester séparément Windows, Mac et Web. Vérifier la reprise de connexion, les restrictions iframe, le parcours Google et le comportement pendant le diaporama sur chaque plateforme.

Le chargement de test sert au développement. La distribution de production passe par le [portail des applications intégrées Microsoft 365 ou Microsoft Marketplace](https://learn.microsoft.com/office/dev/add-ins/publish/publish), après validation sur un domaine HTTPS stable.

## Présentation générée depuis QuizFlow

Dans l'espace enseignant, **Présenter dans > PowerPoint** génère un fichier `.pptx` à partir d'une activité :
titre, « Rejoindre » (QR code), une diapositive par question, podium ou résultats, fin, et les bonnes réponses
dans les notes du présentateur.

L'option **Diapositive QuizFlow en direct** place le complément de contenu sur une diapositive, déjà relié à
l'activité (réglage `quizflowSlideLinkV1`, comme lorsqu'on choisit l'activité dans le complément). Pendant le
diaporama, cliquez sur **Lancer la session** dans cette diapositive.

- Le complément doit être installé (voir ci-dessus). La référence écrite dans le fichier correspond à une
  installation de test sur Windows (`store="developer"`, `storeType="Registry"`). Si PowerPoint ne retrouve pas
  le complément, la diapositive affiche une image de secours : insérez alors QuizFlow à la main et choisissez l'activité.
- En mode édition, QuizFlow peut demander de confirmer l'activité de la diapositive : c'est normal pour une copie.
