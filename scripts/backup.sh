#!/usr/bin/env bash
# Soz Publishing - nightly backup of the database and the uploaded files.
#
# Run it on the server, from the folder that holds docker-compose.yml:
#   ./scripts/backup.sh            backup into ./backups
#   BACKUP_DIR=/srv/backups ./scripts/backup.sh
#
# It writes two files per night and keeps the last KEEP_DAYS of them. It never deletes anything
# else, never touches a remote machine, and never prints a password.
#
# A backup nobody has restored is not a backup: docs/deploy.md says how to try one.

set -Eeuo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"
COMPOSE="${COMPOSE:-docker compose}"
STAMP="$(date --utc +%Y-%m-%dT%H%M%SZ)"

if [ ! -f docker-compose.yml ]; then
  echo "Run this from the folder that holds docker-compose.yml." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

db_file="$BACKUP_DIR/soz-db-$STAMP.sql.gz"
files_file="$BACKUP_DIR/soz-files-$STAMP.tar.gz"

echo "Database -> $db_file"
# --clean --if-exists so the dump can be put back over an existing database.
$COMPOSE exec -T db pg_dump \
  --username="${POSTGRES_USER:-soz}" \
  --dbname=soz \
  --clean --if-exists --no-owner --no-privileges \
  | gzip -9 > "$db_file.part"
mv "$db_file.part" "$db_file"

echo "Uploaded files -> $files_file"
# The manuscripts and the covers live on the storage volume, not in the database.
$COMPOSE exec -T api tar --create --gzip --directory=/app/var/storage . > "$files_file.part"
mv "$files_file.part" "$files_file"

chmod 600 "$db_file" "$files_file"

echo "Removing backups older than $KEEP_DAYS days"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'soz-db-*.sql.gz' -mtime "+$KEEP_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'soz-files-*.tar.gz' -mtime "+$KEEP_DAYS" -delete

echo "Done. $(du -sh "$BACKUP_DIR" | cut -f1) in $BACKUP_DIR"
