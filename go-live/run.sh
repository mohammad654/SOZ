#!/usr/bin/env bash
# Soz go-live test run. scripts/dev.sh reads only .env, and this run needs .env.golive on top of
# it, so this script loads both (.env first) and then starts what you ask for.
#
#   ./go-live/run.sh api       the API on 8081 against soz_test
#   ./go-live/run.sh web       the Angular dev server on 4300
#   ./go-live/run.sh ssr       the built bundle with server rendering on 4302 (npm run build first)
#   ./go-live/run.sh site      one address for both on 4300, the way Caddy serves them together:
#                              /api to the API, everything else to the renderer. The browser tests
#                              open this one, because 4300 is the address the API allows (CORS).
#   ./go-live/run.sh e2e …     the browser flows in Chromium against the two servers above
#   ./go-live/run.sh verify    mvn verify: the unit tests and the *IT tests against soz_it
#   ./go-live/run.sh test      mvn test: the unit tests only
#   ./go-live/run.sh mvn …     any Maven command with the environment loaded
#
# It never prints a value from either file.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

for file in "$root/.env" "$root/.env.golive"; do
  [ -f "$file" ] || { echo "Missing $file" >&2; exit 1; }
  set -a
  # shellcheck disable=SC1091
  . "$file"
  set +a
done

# The integration tests have a database of their own, which they empty before every run.
export SOZ_IT_DB_URL="${SOZ_IT_DB_URL:-jdbc:postgresql://localhost:55432/soz_it}"

case "${1:-}" in
  api)     cd "$root/backend" && exec mvn spring-boot:run ;;
  web)     cd "$root/frontend" && exec npm start -- --port 4300 ;;
  # The real thing: the production bundle rendered by Node, which is what phases flows, layout
  # and speed measure. It needs `cd frontend && npm run build` to have run.
  ssr)     cd "$root/frontend" && PORT=4302 exec node dist/soz-frontend/server/server.mjs ;;
  site)    exec node "$root/go-live/proxy.mjs" ;;
  e2e)     shift; cd "$root/frontend" && exec npx playwright test "$@" ;;
  verify)  shift; cd "$root/backend" && exec mvn verify "$@" ;;
  test)    shift; cd "$root/backend" && exec mvn test "$@" ;;
  mvn)     shift; cd "$root/backend" && exec mvn "$@" ;;
  *)       echo "Usage: ./go-live/run.sh api|web|verify|test|mvn …" >&2; exit 1 ;;
esac
