#!/bin/sh
# Replaces the local PostgreSQL data with db/data.sql (for example after git pull).
# Anything in the local database that was not committed is overwritten.
set -e
cd "$(dirname "$0")/.."

if [ ! -s db/data.sql ]; then
  echo "db-import: db/data.sql not found or empty, nothing to load." >&2
  exit 1
fi
if ! docker compose exec -T db pg_isready -q >/dev/null 2>&1; then
  echo "db-import: the database is not running. Start it with: docker compose up -d" >&2
  exit 1
fi

docker compose exec -T db sh -c 'psql -q -v ON_ERROR_STOP=1 --single-transaction \
  -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < db/data.sql > /dev/null
echo "db-import: loaded db/data.sql into the local database (sign in again if needed)"
