#!/usr/bin/env bash
# Restore only into an ephemeral, network-disabled PostgreSQL 17 container.
set -euo pipefail
umask 077
private_errors=$(mktemp)
exec 3>&2
trap 'code=$?; rm -f "$private_errors"; if [[ -n "${name:-}" ]]; then docker rm -f "$name" >/dev/null 2>&1 || true; fi; if ((code)); then echo "ISOLATED_RECOVERY_FAILED_REVIEW_REQUIRED" >&3; fi' EXIT
exec 2>"$private_errors"
[[ "${TWELVESPEC_BACKUP_APPROVED:-0}" == 1 ]] || { echo 'BACKUP_ACTIVATION_APPROVAL_REQUIRED' >&2; exit 1; }
case "${BACKUP_PROJECT_REF:-}" in crudysupwmhfdmedzbnb|mtihnarlkprmyahbxlrl) ;; *) echo 'BACKUP_PROJECT_NOT_APPROVED' >&2; exit 1;; esac
[[ "${RESTIC_REPOSITORY:-}" == "s3:https://4ec2144c2d67567d5fed301d0db45ea8.r2.cloudflarestorage.com/twelvespec-pilot-backups/${BACKUP_PROJECT_REF}" ]] || { echo 'PRIVATE_BACKUP_DESTINATION_REQUIRED' >&2; exit 1; }
name="twelvespec-restore-${BACKUP_PROJECT_REF}-${GITHUB_RUN_ID:-local}"
restic --no-lock check --read-data --quiet
# Fail if the newest completed snapshot is stale rather than reporting an old
# archive as today's recovered state. The receipt contains no customer content.
restic --no-lock snapshots --host "twelvespec-${BACKUP_PROJECT_REF}" --tag daily --latest 1 --json | python3 -c '
import sys,json,datetime
s=json.load(sys.stdin)
assert len(s)==1, "BACKUP_SNAPSHOT_MISSING"
t=datetime.datetime.fromisoformat(s[0]["time"].replace("Z","+00:00"))
assert 0 <= (datetime.datetime.now(datetime.timezone.utc)-t).total_seconds() <= 30*3600, "BACKUP_SNAPSHOT_STALE"
'
docker run --detach --network none --name "$name" --memory 2g \
 --tmpfs /var/lib/postgresql/data:rw,noexec,nosuid,size=1500m \
 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17 >/dev/null
for ((i=0;i<60;i++)); do
 if docker exec "$name" pg_isready -U postgres >/dev/null 2>&1; then break; fi
 if ((i==59)); then echo 'ISOLATED_RECOVERY_STARTUP_FAILED' >&2; exit 1; fi
 sleep 1
done
docker exec "$name" psql -X -U postgres --set ON_ERROR_STOP=1 --quiet -c 'create role ts_runtime nologin; create role ts_website_reader nologin; create role ts_backup_reader nologin; drop schema public;'
restic --no-lock dump --host "twelvespec-${BACKUP_PROJECT_REF}" --tag daily latest /platform.dump \
 | docker exec -i "$name" pg_restore -U postgres --dbname postgres --no-owner --no-privileges --exit-on-error --single-transaction
docker exec -i "$name" psql -X -U postgres --set ON_ERROR_STOP=1 --quiet < infra/backup/verify-restored.sql
echo 'Monthly isolated restore, schema, constraints and stored-media checks completed.'
