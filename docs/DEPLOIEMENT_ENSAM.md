# Déployer QuizFlow sur le serveur de l'ENSAM

Serveur : `172.20.0.12` (CentOS Stream 9, Docker 29 et Compose 5 déjà installés), partagé avec GitLab.
Adresse : **https://quizart.ensam-umi.ac.ma**. Le nginx du serveur reçoit le HTTPS et renvoie vers
`http://localhost:8081`, où tourne QuizFlow (frontend). Pas de Caddy sur ce serveur.

## 1. Avant de commencer (avec l'accord de l'administrateur)

**Place sur le disque.** Le journal du conteneur GitLab occupait 47 Go et remplissait `/`.
Le vider ne touche ni aux données ni au fonctionnement de GitLab :

```bash
sudo truncate -s 0 "$(sudo docker inspect --format='{{.LogPath}}' gitlab)"
df -h /
```

Pour l'avenir, limiter les journaux Docker (pris en compte au prochain redémarrage de Docker,
qui coupe GitLab une ou deux minutes) :

```bash
echo '{ "log-driver": "json-file", "log-opts": { "max-size": "50m", "max-file": "3" } }' | sudo tee /etc/docker/daemon.json
```

**Mémoire.** GitLab utilise environ 12 Go sur 15. QuizFlow est limité à environ 3 Go au total
(voir `deploy/ensam/docker-compose.ensam.yml`). Réduire les processus de GitLab libère de la place :
dans `/srv/gitlab/config/gitlab.rb`, `puma['worker_processes'] = 4`, puis `sudo docker exec gitlab gitlab-ctl reconfigure`.

**Emails.** Le mode production exige un vrai envoi d'emails : un compte Gmail avec un
mot de passe d'application (Compte Google > Sécurité > Mots de passe des applications).

## 2. Installer

```bash
cd ~
git clone https://github.com/youssrahaddouch0103-coder/QuizFlow.git quizflow
cd quizflow
bash deploy/ensam/install-ensam.sh
```

Le projet est dans `/home` (199 Go libres). Le script vérifie la place, crée `.env` avec des secrets
aléatoires (clé Groq et Gmail demandées), construit et démarre QuizFlow sur `127.0.0.1:8081`.

## 3. nginx du serveur (administrateur)

Le bloc `quizart.ensam-umi.ac.ma` existe déjà et renvoie vers `localhost:8081`. Il faut y ajouter
le temps réel (WebSocket sur `/ws`) et la taille d'import des PDF : modèle complet dans
`deploy/ensam/nginx-quizart.conf`. Puis :

```bash
sudo nginx -t && sudo systemctl reload nginx
```

SELinux est actif : si nginx répond « 502 », autoriser nginx à joindre un port local :
`sudo setsebool -P httpd_can_network_connect 1`.

**Certificat.** Le certificat actuel est auto-signé : les téléphones affichent une alerte, et
PowerPoint et Teams refusent de charger le complément. Il faut un vrai certificat, par exemple
Let's Encrypt (si le port 80 est joignable depuis Internet par `196.200.144.59`) :

```bash
sudo dnf install -y certbot python3-certbot-nginx
sudo certbot --nginx -d quizart.ensam-umi.ac.ma
```

**DNS.** `quizart.ensam-umi.ac.ma` renvoie deux adresses (`196.200.144.59` et `172.20.0.12`).
L'adresse interne dans le DNS public peut faire échouer des connexions depuis l'extérieur :
il vaut mieux ne publier que l'adresse publique.

## 4. Commandes utiles (dans ~/quizflow)

```bash
DC="sudo docker compose -f docker-compose.prod.yml -f deploy/ensam/docker-compose.ensam.yml"
$DC ps                                   # état
$DC logs -f --tail 80 backend            # journaux
git pull && $DC up -d --build frontend   # mise à jour
sudo docker stats --no-stream            # mémoire utilisée
sh deploy/backup.sh                      # sauvegarde des bases
```
