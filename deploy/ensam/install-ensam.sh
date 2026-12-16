#!/usr/bin/env bash
# Déploie QuizFlow sur le serveur de l'ENSAM (CentOS Stream 9, Docker déjà installé).
# À lancer depuis le dossier du projet cloné, par exemple ~/quizflow :   bash deploy/ensam/install-ensam.sh
# On peut le relancer : il garde le .env existant et reconstruit l'application.
set -euo pipefail
cd "$(dirname "$0")/../.."

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
stop() { printf '\n\033[1;31m!! %s\033[0m\n' "$*"; exit 1; }
DC="sudo docker compose -f docker-compose.prod.yml -f deploy/ensam/docker-compose.ensam.yml"

# 1. Vérifications : Docker, place sur le disque de Docker, port 8081 libre
command -v docker >/dev/null || stop "Docker n'est pas installé."
root=$(sudo docker info --format '{{.DockerRootDir}}')
free_gb=$(df -BG --output=avail "$root" | tail -1 | tr -dc '0-9')
[ "${free_gb:-0}" -ge 8 ] || stop "Seulement ${free_gb} Go libres pour Docker ($root). Il en faut au moins 8 : voir docs/DEPLOIEMENT_ENSAM.md, étape 1."
if sudo ss -ltn '( sport = :8081 )' | grep -q 8081 && ! $DC ps -q frontend 2>/dev/null | grep -q .; then
  stop "Le port 8081 est déjà utilisé par un autre programme."
fi

# 2. Fichier .env : créé une seule fois, avec des secrets aléatoires
if [ ! -f .env ]; then
  say "Configuration (une seule fois)"
  read -rsp "Clé API Groq : " groq; echo
  read -rp  "Adresse Gmail d'envoi des emails : " mail
  read -rsp "Mot de passe d'application Gmail (16 lettres) : " mailpass; echo
  rand() { openssl rand -hex "$1"; }
  umask 077
  cat > .env <<ENV
# Fichier propre à ce serveur. Ne jamais le pousser sur GitHub.
DOMAIN=quizart.ensam-umi.ac.ma

LLM_PROVIDER=groq
LLM_API_KEY=$groq
LLM_MODEL=openai/gpt-oss-120b

DB_PASSWORD=$(rand 24)
MONGO_PASSWORD=$(rand 24)
JWT_SECRET=$(rand 48)
AI_INTERNAL_TOKEN=$(rand 32)
APP_EMAILVERIFICATION_HMACKEY=$(rand 32)

APP_EMAILVERIFICATION_FROM=$mail
SPRING_MAIL_HOST=smtp.gmail.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=$mail
SPRING_MAIL_PASSWORD=$mailpass

GOOGLE_CLIENT_ID=
VITE_GOOGLE_MEET_PROJECT_NUMBER=
ENV
  echo ".env créé (modifiable avec : nano .env)"
fi

# 3. Construction et démarrage (sans Caddy : le nginx du serveur fait le HTTPS)
say "Construction et démarrage (10 à 20 minutes la première fois)"
$DC up -d --build frontend

# 4. Vérification locale
say "Vérification"
for i in $(seq 1 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:8081/api/public/config; then
    say "QuizFlow répond sur http://127.0.0.1:8081. Adresse publique : https://quizart.ensam-umi.ac.ma"
    exit 0
  fi
  sleep 5
done
$DC ps
stop "Le backend ne répond pas encore. Journaux : $DC logs --tail 80 backend"
