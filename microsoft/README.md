# QuizFlow dans PowerPoint et Teams

Pas besoin de déployer le site : QuizFlow tourne toujours sur votre PC avec `docker compose up --build`.
Il faut seulement une adresse **HTTPS**, car PowerPoint et Teams refusent le HTTP.

| Pour | Adresse HTTPS | Comment |
|---|---|---|
| PowerPoint | `https://localhost:3443` | certificat de développement Microsoft (étape 1) |
| Teams | `https://xxxx.trycloudflare.com` | tunnel Cloudflare gratuit (étape 3) |

Toutes les commandes se lancent dans PowerShell, depuis le dossier du projet
(`cd C:\projet_initiation\QuizFlow\quizflow`).

---

## 1. Activer HTTPS (une seule fois)

```powershell
npx office-addin-dev-certs install
New-Item -ItemType Directory -Force certs
Copy-Item "$env:USERPROFILE\.office-addin-dev-certs\localhost.*" certs\
docker compose up --build -d
```

Windows demande d'accepter un certificat : répondez **Oui**.
Vérifiez ensuite que `https://localhost:3443` ouvre QuizFlow dans le navigateur, sans alerte.

Le dossier `certs/` contient une clé privée : il est ignoré par Git, ne le partagez pas.

## 2. Complément PowerPoint

```powershell
node microsoft/build.mjs
npx office-addin-dev-settings sideload microsoft\out\powerpoint-manifest.xml desktop
```

PowerPoint s'ouvre avec le complément installé. Ensuite :

1. Onglet **Accueil > Compléments** (ou **Insertion > Mes compléments**), puis choisissez **QuizFlow**. Un cadre apparaît sur la diapositive : agrandissez-le.
2. Pendant la préparation, connectez-vous par email dans la diapositive, cliquez sur **Créer un quiz**, saisissez les questions et leurs réponses et cliquez sur **Enregistrer et insérer**. Vous pouvez aussi choisir une activité existante. Enregistrez ensuite le fichier .pptx. QuizFlow retrouve l’activité à l’ouverture suivante. Tant que votre session est valide, vous pouvez la lancer sans vous reconnecter. Si c’est votre PC, cochez **Rester connecté sur ce PC pendant 14 jours** au moment de la connexion. **Se déconnecter** retire cet accès.
   Si vous utilisez Google, ouvrez **Autre option : se connecter avec Google**. Connectez-vous dans le navigateur et collez le code obtenu dans la diapositive. Le code est valable deux minutes et ne fonctionne qu’une fois.
   Ajoutez `https://localhost:3443` aux origines JavaScript autorisées du client Web Google de QuizFlow.
3. Pendant le diaporama, cliquez sur **Lancer la session** : pilotez les questions et affichez les résultats dans la diapositive, puis cliquez sur **Retour à la diapositive**.

Avec PowerPoint en ligne (office.com) : **Accueil > Compléments > Plus de paramètres > Charger mon complément**, puis choisissez `microsoft\out\powerpoint-manifest.xml`.

> Le QR code pointe vers `localhost` : les téléphones ne peuvent pas l'ouvrir. Mettez `PUBLIC_URL=http://<IP du PC>:3000`
> dans `.env` (ou l'adresse du tunnel de l'étape 3), puis relancez `docker compose up -d`.

## 3. Application Teams

### Préparer le paquet

Déployez QuizFlow sur une origine HTTPS accessible aux comptes de test et configurez la même adresse dans `PUBLIC_URL` pour les QR codes et liens externes. Vérifiez que le proxy transmet aussi les connexions WSS vers `/ws`.

La génération Teams peut se faire indépendamment des manifestes PowerPoint.

```powershell
python microsoft/teams/package.py https://quizflow.example.org
python microsoft/teams/package.py https://quizflow.example.org --check
```

Remplacez l’adresse d’exemple par celle du serveur de test. Le ZIP `microsoft/out/quizflow-teams.zip` contient le manifeste et les deux icônes. Pour vérifier également le schéma JSON, fournissez `--schema` avec une copie du schéma Microsoft correspondant à la version du manifeste. Le package demande `MeetingStage.Write.Chat` en délégué pour les réunions Teams hors canal.

### Installer et tester

1. Importez le ZIP dans le [portail développeur Teams](https://dev.teams.microsoft.com/) et lancez sa validation. Le compte et le tenant doivent autoriser les applications personnalisées.
2. Dans Teams, ajoutez QuizFlow à une réunion planifiée hors canal. Ouvrez son panneau de réunion, connectez-vous avec un compte QuizFlow de test et créez un quiz ou sélectionnez-en un.
3. Lancez la session, partagez-la sur la scène et rejoignez depuis un deuxième compte Teams. Un troisième participant peut utiliser le QR code ou le lien. Dans le panneau animateur, ouvrez la question, recueillez les réponses, puis vérifiez les résultats.
4. Vérifiez qu’un participant Teams dépourvu du droit de partager reçoit l’option de participation et que l’animateur peut reprendre une session active. Testez aussi une déconnexion réseau puis la resynchronisation.

Un tunnel éphémère peut convenir à un test isolé. En cas de changement de domaine, mettez à jour `PUBLIC_URL`, regénérez le ZIP et mettez à jour l’application Teams. Le test en tenant, le déploiement privé et la publication dans le Teams Store sont des étapes distinctes. Les pages de confidentialité et de conditions livrées ici décrivent le test et doivent être validées avec l’éditeur de l’application avant une publication officielle.
