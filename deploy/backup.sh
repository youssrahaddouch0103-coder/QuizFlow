#!/bin/sh
# Read-only logical backups. Run from the deployment host; transfer off-host afterwards.
set -eu
cd "$(dirname "$0")/.."
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
destination="backups/$stamp"
mkdir -p "$destination"
docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U quizflow -d quizflow -Fc > "$destination/postgres.dump.part"
mv "$destination/postgres.dump.part" "$destination/postgres.dump"
docker compose -f docker-compose.prod.yml exec -T mongo sh -c 'mongodump --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db quizflow --archive --gzip' > "$destination/mongo.archive.gz.part"
mv "$destination/mongo.archive.gz.part" "$destination/mongo.archive.gz"
echo "Sauvegarde terminée : $destination"
