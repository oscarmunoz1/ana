#!/bin/bash
# Session manager for Ana WhatsApp bot
# Usage: ./session-manager.sh load|save <phone_id> [session_data]

set -e

DB_HOST="${DB_POSTGRESDB_HOST:-postgres}"
DB_PORT="${DB_POSTGRESDB_PORT:-5432}"
DB_NAME="${DB_POSTGRESDB_DATABASE:-n8n_ana}"
DB_USER="${DB_POSTGRESDB_USER:-n8n_user}"
DB_PASS="${DB_POSTGRESDB_PASSWORD:-n8n_password}"

ACTION=$1
PHONE_ID=$2
SESSION_DATA=$3

export PGPASSWORD="$DB_PASS"

case $ACTION in
  load)
    result=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -A -c \
      "SELECT session_data FROM ana_sessions WHERE phone_id = '$PHONE_ID' LIMIT 1" 2>/dev/null || echo '{}')
    if [ -z "$result" ] || [ "$result" = "" ]; then
      echo '{}'
    else
      echo "$result"
    fi
    ;;
  save)
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c \
      "INSERT INTO ana_sessions (phone_id, session_data, updated_at)
       VALUES ('$PHONE_ID', '$SESSION_DATA'::jsonb, NOW())
       ON CONFLICT (phone_id)
       DO UPDATE SET session_data = '$SESSION_DATA'::jsonb, updated_at = NOW()" > /dev/null 2>&1
    echo '{"success": true}'
    ;;
  *)
    echo '{"error": "Invalid action. Use load or save"}'
    exit 1
    ;;
esac
