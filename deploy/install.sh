#!/usr/bin/env bash
# Installe et lance QuizFlow sur un serveur Ubuntu neuf (testé pour Oracle Cloud, Ubuntu 24.04 ARM).
# À lancer depuis le dossier du projet cloné :   bash deploy/install.sh
# On peut le relancer sans risque : il ne refait que ce qui manque.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }

# 1. Docker
if ! command -v docker >/dev/null 2>&1; then
  say "Installation de Docker"
  sudo apt-get update -y
  sudo apt-get install -y docker.io docker-compose-v2
  sudo systemctl enable --now docker
fi
if ! docker compose version >/dev/null 2>&1 && ! sudo docker compose version >/dev/null 2>&1; then
  sudo apt-get install -y docker-compose-v2
fi

# 2. Pare-feu du serveur : les images Ubuntu d'Oracle bloquent tout sauf SSH.
#    (Il faut AUSSI ouvrir les ports 80 et 443 dans la « Security List » d'Oracle, voir le guide.)
if command -v iptables >/dev/null 2>&1; then
  for port in 80 443; do
    if ! sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null; then
      say "Ouverture du port $port"
      sudo iptables -I INPUT 5 -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
        || sudo iptables -I INPUT -p tcp --dport "$port" -j ACCEPT
    fi
  done
  sudo iptables -C INPUT -p udp --dport 443 -j ACCEPT 2>/dev/null \
    || sudo iptables -I INPUT 5 -p udp --dport 443 -j ACCEPT 2>/dev/null || true
  if command -v netfilter-persistent >/dev/null 2>&1; then
    sudo netfilter-persistent save >/dev/null
  fi
fi

# 3. Fichier .env : créé une seule fois, avec des secrets aléatoires.
if [ ! -f .env ]; then
  say "Configuration"
  read -rp "Nom de domaine (ex. quizflow.duckdns.org) : " domain
  read -rsp "Clé API Groq (laisser vide pour le mode démo sans IA) : " groq; echo
  rand() { openssl rand -hex "$1"; }
  umask 077
  cat > .env <<ENV
# Fichier propre à ce serveur. Ne jamais le pousser sur GitHub.
DOMAIN=$domain

LLM_PROVIDER=groq
LLM_API_KEY=$groq
LLM_MODEL=openai/gpt-oss-120b

DB_PASSWORD=$(rand 24)
JWT_SECRET=$(rand 48)
AI_INTERNAL_TOKEN=$(rand 32)
APP_EMAILVERIFICATION_HMACKEY=$(rand 32)

# Emails (codes de confirmation, mot de passe oublié).
# log  : les codes s'affichent dans « docker compose -f docker-compose.prod.yml logs backend ».
# smtp : vrais emails, remplir les lignes SPRING_MAIL_* (voir docs/DEPLOIEMENT.md).
APP_MAIL_MODE=log
APP_EMAILVERIFICATION_FROM=
SPRING_MAIL_HOST=
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=
SPRING_MAIL_PASSWORD=

GOOGLE_CLIENT_ID=
VITE_GOOGLE_MEET_PROJECT_NUMBER=
ENV
  echo ".env créé (modifiable avec : nano .env)"
fi

# 4. Lancement
say "Construction et démarrage (10 à 20 minutes la première fois)"
DC="docker compose"
docker info >/dev/null 2>&1 || DC="sudo docker compose"
$DC -f docker-compose.prod.yml up -d --build

domain=$(grep '^DOMAIN=' .env | cut -d= -f2)
say "Terminé. Ouvrez https://$domain (le certificat HTTPS peut prendre une minute)."
echo "Suivre les journaux :  $DC -f docker-compose.prod.yml logs -f backend"
