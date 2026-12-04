# QuizFlow dans Google Meet

Le module utilise le SDK Google Meet 1.1.0. Le panneau animateur réutilise l’éditeur, le lancement de session et le pilotage QuizFlow. La scène utilise le parcours participant et les réponses restent sur le serveur QuizFlow.

## Préparer le déploiement de test

Le raccordement du module au serveur QuizFlow reste à effectuer. Pour préparer le manifeste, passez l’origine HTTPS qui hébergera les pages QuizFlow, les API et le WebSocket.

```powershell
node google/meet/deployment.mjs https://quizflow.example.org DEPLOYMENT.json
```

Le manifeste référence uniquement cette origine, la page de panneau `/meet/panel` et le logo QuizFlow. Le partage interactif ouvre une page `/meet/stage/join/<code>`. Le lien contient le code public de la session.

1. Dans un projet Google Cloud de test, activez **Google Workspace Marketplace SDK** et **Google Workspace Add-ons API**.
2. Configurez au build `VITE_GOOGLE_MEET_PROJECT_NUMBER` avec le numéro du projet, puis déployez l’application et renseignez `PUBLIC_URL` avec la même origine HTTPS.
3. Dans le SDK Marketplace, créez un déploiement HTTP avec le manifeste et installez-le sur le compte de test depuis la console Google Cloud.
4. Ouvrez une réunion Meet, puis **Activités → QuizFlow**. Connectez-vous au panneau avec un compte QuizFlow de démonstration et partagez une session sur la scène. Rejoignez-la depuis un deuxième compte Meet et depuis le QR code. Comparez les réponses et le classement dans le panneau.
5. Répétez le parcours avec les cookies tiers désactivés. Vérifiez aussi la reprise de la session et les droits de l’animateur.

La configuration du projet Cloud, l’installation privée et la publication sont gérées dans Google Workspace Marketplace. Le numéro de projet est un identifiant public. Le navigateur charge le SDK depuis `www.gstatic.com`.

[Déployer un complément Meet](https://developers.google.com/workspace/meet/add-ons/guides/deploy-add-on) · [Partager une activité](https://developers.google.com/workspace/meet/add-ons/guides/collaborate-in-the-add-on)
