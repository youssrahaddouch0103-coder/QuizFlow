# Mettre QuizFlow en ligne (Oracle Cloud gratuit)

Résultat : QuizFlow accessible à tous sur `https://<votre-nom>.duckdns.org`, avec un certificat
HTTPS automatique. Les QR codes, PowerPoint et Teams utilisent cette adresse : plus besoin du tunnel.

Ce qu'il faut : un compte Oracle Cloud (gratuit, une carte bancaire est demandée pour vérifier
l'identité, rien n'est débité), un compte GitHub, et la clé Groq.

---

## 1. Créer le serveur (console Oracle Cloud)

1. **Menu > Compute > Instances > Create instance**.
2. **Image** : *Canonical Ubuntu 24.04*.
3. **Shape** : *Change shape > Ampere > VM.Standard.A1.Flex*, **2 OCPU** et **12 Go** de mémoire
   (c'est la limite gratuite).
   Si Oracle répond *Out of capacity*, réessayez plus tard ou choisissez un autre *Availability domain*.
4. **Add SSH keys** : *Generate a key pair for me*, puis **téléchargez la clé privée**
   (fichier `ssh-key-xxxx.key`). Rangez-la, par exemple dans `C:\Users\<vous>\.ssh\quizflow.key`.
5. **Create**. Notez l'**adresse IP publique** de l'instance.

### Ouvrir les ports 80 et 443

*Instance > Subnet > Security List par défaut > Add Ingress Rules* :

| Source CIDR | Protocole | Port de destination |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

## 2. Nom de domaine gratuit (DuckDNS)

1. Connectez-vous sur https://www.duckdns.org (avec GitHub par exemple).
2. Choisissez un nom, par exemple `quizflow-ensam`, et mettez l'IP publique du serveur dans **current ip**.
3. Votre adresse sera `quizflow-ensam.duckdns.org`.

## 3. Installer QuizFlow sur le serveur

Depuis PowerShell, sur votre PC :

```powershell
ssh -i $env:USERPROFILE\.ssh\quizflow.key ubuntu@<IP_PUBLIQUE>
```

(Si Windows refuse la clé car elle est « trop ouverte » :
`icacls $env:USERPROFILE\.ssh\quizflow.key /inheritance:r /grant:r "$($env:USERNAME):R"`.)

Puis, **sur le serveur** :

```bash
git clone https://github.com/youssrahaddouch0103-coder/QuizFlow.git quizflow
cd quizflow
bash deploy/install.sh
```

Si le dépôt est privé, GitHub demande un identifiant et un mot de passe : donnez votre nom
d'utilisateur et un *personal access token* (GitHub > Settings > Developer settings > Tokens),
pas votre mot de passe.

Le script installe Docker, ouvre le pare-feu du serveur, vous demande le nom de domaine et la clé Groq,
génère des mots de passe aléatoires dans `.env`, puis construit et démarre tout.
La première construction prend 10 à 20 minutes.

Ouvrez ensuite `https://quizflow-ensam.duckdns.org`.

## 4. Commandes utiles (sur le serveur, dans `~/quizflow`)

```bash
# État des conteneurs
docker compose -f docker-compose.prod.yml ps
# Journaux du backend (les codes de confirmation y apparaissent si APP_MAIL_MODE=log)
docker compose -f docker-compose.prod.yml logs -f backend
# Mettre à jour après un push sur main
git pull && docker compose -f docker-compose.prod.yml up -d --build
# Modifier la configuration, puis appliquer
nano .env && docker compose -f docker-compose.prod.yml up -d
```

Sauvegarde de la base PostgreSQL :

```bash
docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U quizflow quizflow > sauvegarde.sql
```

## 5. Emails réels (inscription, mot de passe oublié)

Par défaut (`APP_MAIL_MODE=log`), les codes de confirmation ne sont pas envoyés : ils s'affichent
dans les journaux du backend. Pour envoyer de vrais emails avec un compte Gmail :

1. Sur le compte Google : activez la validation en deux étapes, puis créez un
   **mot de passe d'application** (Compte Google > Sécurité > Mots de passe des applications).
2. Dans `.env` sur le serveur :

```
APP_MAIL_MODE=smtp
APP_EMAILVERIFICATION_FROM=votre.adresse@gmail.com
SPRING_MAIL_HOST=smtp.gmail.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=votre.adresse@gmail.com
SPRING_MAIL_PASSWORD=<mot de passe d'application>
```

3. `docker compose -f docker-compose.prod.yml up -d`.

## 6. Connexion Google

Dans la console Google Cloud, client OAuth de QuizFlow : ajoutez
`https://quizflow-ensam.duckdns.org` aux **origines JavaScript autorisées**, puis mettez
`GOOGLE_CLIENT_ID` dans `.env`.

## 7. PowerPoint, Teams et Meet avec l'adresse définitive

Sur votre PC, dans le dossier du projet :

```powershell
node microsoft/build.mjs quizflow-ensam.duckdns.org
python microsoft/teams/package.py https://quizflow-ensam.duckdns.org
node google/meet/deployment.mjs https://quizflow-ensam.duckdns.org microsoft\out\meet-deployment.json
```

- **PowerPoint** : chargez `microsoft\out\powerpoint-manifest.xml` (et `powerpoint-pane-manifest.xml`)
  avec *Accueil > Compléments > Plus de paramètres > Charger mon complément*.
- **Teams** : importez `microsoft\out\quizflow-teams.zip` (voir `microsoft/README.md`).
- **Meet** : voir `google/meet/README.md`.

Ces fichiers ne changent plus tant que l'adresse ne change pas.

## Sécurité

- `.env` reste sur le serveur uniquement (il est ignoré par Git).
- Seuls les ports 22 (SSH), 80 et 443 sont ouverts ; les bases de données ne sont pas accessibles
  depuis Internet.
- Les mots de passe des bases et les secrets sont générés au hasard par `deploy/install.sh`.
