#!/bin/sh
# Saves the current PostgreSQL data into db/data.sql, the file that goes into git.
# Sign-in tokens (auth_sessions rows) are left out on purpose: anyone who can read
# the repository could otherwise sign in as those users.
set -e
cd "$(dirname "$0")/.."

if ! docker compose exec -T db pg_isready -q >/dev/null 2>&1; then
  echo "db-export: the database is not running. Start it with: docker compose up -d" >&2
  exit 1
fi

docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists --no-owner --no-privileges --exclude-table-data=auth_sessions' > db/.data.sql.raw
# Newer pg_dump versions add a random "\restrict" token on every run; drop it so the
# file only changes when the data changes.
sed -e '/^\\restrict /d' -e '/^\\unrestrict /d' db/.data.sql.raw > db/.data.sql.tmp
mv db/.data.sql.tmp db/data.sql
echo "db-export: saved db/data.sql"
