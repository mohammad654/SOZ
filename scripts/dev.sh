#!/usr/bin/env bash
# Soz Publishing - start the API or the frontend for local work.
#
#   ./scripts/dev.sh api     the Spring Boot API
#   ./scripts/dev.sh web     the Angular dev server
#
# Maven and npm do not read .env by themselves; only docker-compose does. This script reads it and
# puts the values in the environment, so one file decides the port, the database and the rest.
# It never prints a value.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -f "$root/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$root/.env"
  set +a
else
  echo "No .env found. Copy .env.example to .env and fill it in." >&2
  exit 1
fi

case "${1:-}" in
  api)
    echo "API on port ${SOZ_API_PORT:-8080}, profile ${SPRING_PROFILES_ACTIVE:-dev}"
    cd "$root/backend" && exec mvn spring-boot:run
    ;;
  web)
    echo "Dev server on 4200, API calls proxied to ${SOZ_API_ORIGIN:-http://localhost:8080}"
    cd "$root/frontend" && exec npm start
    ;;
  *)
    echo "Usage: ./scripts/dev.sh api|web" >&2
    exit 1
    ;;
esac
