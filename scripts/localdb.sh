#!/usr/bin/env bash
# Soz Publishing - the local PostgreSQL for development, inside this folder and without sudo.
#
#   ./scripts/localdb.sh start | stop | status | psql
#
# PostgreSQL 16 is unpacked under .localdb/root from the Ubuntu packages, the cluster lives in
# .localdb/data and it listens on the port in SOZ_DB_URL. Nothing outside this folder is touched
# and nothing it makes is committed; .gitignore keeps .localdb out. To set it up on a new machine:
#
#   mkdir -p .localdb/deb && (cd .localdb/deb && apt-get download postgresql-16 \
#     postgresql-client-16 postgresql-client-common postgresql-common libpq5)
#   for d in .localdb/deb/*.deb; do dpkg -x "$d" .localdb/root; done
#
# It is development only. Production runs the PostgreSQL of docker-compose.yml.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
bin="$root/.localdb/root/usr/lib/postgresql/16/bin"
data="$root/.localdb/data"
log="$root/.localdb/postgres.log"

# The port and the account come from .env, so one file decides them. No value is ever printed.
set -a
# shellcheck disable=SC1091
. "$root/.env"
set +a
port="$(printf '%s' "${SOZ_DB_URL}" | sed -E 's#.*:([0-9]+)/.*#\1#')"

export PGPORT="$port"
export PGHOST="$root/.localdb"
export PGDATA="$data"

case "${1:-}" in
  start)
    if [ ! -f "$data/PG_VERSION" ]; then
      echo "First start: making the cluster in .localdb/data"
      # trust over the local socket for psql, a real password over TCP, which is what the API uses.
      "$bin/initdb" --pgdata="$data" --encoding=UTF8 --locale=C.UTF-8 --username=postgres \
        --auth-local=trust --auth-host=scram-sha-256 >/dev/null
    fi
    "$bin/pg_ctl" --pgdata="$data" --log="$log" \
      --options="-p $port -k $PGHOST -c listen_addresses=127.0.0.1" --wait start
    # The account the API signs in with. Made once, idempotent, and the password stays unprinted.
    if ! "$bin/psql" --username=postgres --dbname=postgres --tuples-only --no-align \
        --command="SELECT 1 FROM pg_roles WHERE rolname = '$SOZ_DB_USERNAME'" | grep -q 1; then
      "$bin/psql" --username=postgres --dbname=postgres --quiet \
        --command="CREATE USER \"$SOZ_DB_USERNAME\" WITH PASSWORD '$SOZ_DB_PASSWORD'"
      echo "Made the database user."
    fi
    if ! "$bin/psql" --username=postgres --dbname=postgres --tuples-only --no-align \
        --command="SELECT 1 FROM pg_database WHERE datname = 'soz'" | grep -q 1; then
      "$bin/psql" --username=postgres --dbname=postgres --quiet \
        --command="CREATE DATABASE soz OWNER \"$SOZ_DB_USERNAME\" ENCODING 'UTF8' TEMPLATE template0"
      echo "Made the soz database."
    fi
    # V1 runs CREATE EXTENSION pg_trgm, which an ordinary owner may not do (§17).
    "$bin/psql" --username=postgres --dbname=postgres --quiet \
      --command="ALTER ROLE \"$SOZ_DB_USERNAME\" SUPERUSER"
    echo "PostgreSQL 16 is up on 127.0.0.1:$port. Log: .localdb/postgres.log"
    ;;
  stop)
    "$bin/pg_ctl" --pgdata="$data" --wait --mode=fast stop
    ;;
  status)
    "$bin/pg_ctl" --pgdata="$data" status
    ;;
  psql)
    shift
    exec "$bin/psql" --username=postgres --dbname=soz "$@"
    ;;
  *)
    echo "Usage: ./scripts/localdb.sh start|stop|status|psql" >&2
    exit 1
    ;;
esac
