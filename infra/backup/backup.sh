#!/usr/bin/env bash
# Explicitly enabled, read-only source export. Never called by the app runtime.
set -euo pipefail
umask 077
# Never expose a database diagnostic or an archive payload in public CI logs.
private_errors=$(mktemp)
exec 3>&2
trap 'code=$?; rm -f "$private_errors"; if ((code)); then echo "BACKUP_FAILED_REVIEW_REQUIRED" >&3; fi' EXIT
exec 2>"$private_errors"
[[ "${TWELVESPEC_BACKUP_APPROVED:-0}" == 1 ]] || { echo 'BACKUP_ACTIVATION_APPROVAL_REQUIRED' >&2; exit 1; }
case "${BACKUP_PROJECT_REF:-}" in crudysupwmhfdmedzbnb|mtihnarlkprmyahbxlrl) ;; *) echo 'BACKUP_PROJECT_NOT_APPROVED' >&2; exit 1;; esac
[[ "${PGSSLMODE:-}" == verify-full && "${PGSSLROOTCERT:-}" == system && "${PGDATABASE:-}" == postgres && "${PGPORT:-}" == 5432 ]] || { echo 'RESTRICTED_TLS_BACKUP_CONNECTION_REQUIRED' >&2; exit 1; }
case "${PGHOST:-}" in "db.${BACKUP_PROJECT_REF}.supabase.co"|*.pooler.supabase.com) ;; *) echo 'BACKUP_HOST_NOT_APPROVED' >&2; exit 1;; esac
[[ "${PGUSER:-}" == ts_backup_reader || "${PGUSER:-}" == "ts_backup_reader.${BACKUP_PROJECT_REF}" ]] || { echo 'READ_ONLY_BACKUP_LOGIN_REQUIRED' >&2; exit 1; }
[[ "${RESTIC_REPOSITORY:-}" == "s3:https://4ec2144c2d67567d5fed301d0db45ea8.r2.cloudflarestorage.com/twelvespec-pilot-backups/${BACKUP_PROJECT_REF}" ]] || { echo 'PRIVATE_BACKUP_DESTINATION_REQUIRED' >&2; exit 1; }
backup_password="${RESTIC_PASSWORD:-}"
[[ ${#backup_password} -ge 32 && -n "${PGPASSWORD:-}" ]] || { echo 'BACKUP_SECRETS_REQUIRED' >&2; exit 1; }
export PGCONNECT_TIMEOUT=15 PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=300000 -c lock_timeout=5000 -c timezone=UTC'
psql -X --no-password --quiet --set ON_ERROR_STOP=1 >/dev/null <<'SQL'
do $$ begin
 if current_user<>'ts_backup_reader' or exists(select 1 from pg_roles where rolname=current_user and (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole)) then raise exception 'RESTRICTED_BACKUP_ROLE_REQUIRED'; end if;
 if exists(select 1 from pg_tables where schemaname in ('app','public') and has_table_privilege(current_user,format('%I.%I',schemaname,tablename),'INSERT,UPDATE,DELETE,TRUNCATE')) then raise exception 'BACKUP_WRITE_PRIVILEGE_DENIED'; end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='app' and c.relkind='r' and not(c.relrowsecurity and c.relforcerowsecurity)) then raise exception 'FORCED_RLS_REQUIRED'; end if;
end $$;
SQL
# stdin-from-command refuses a failed pg_dump rather than blessing a partial
# archive as a successful backup. Restic encrypts/authenticates before upload.
restic --retry-lock 2m backup --quiet --host "twelvespec-${BACKUP_PROJECT_REF}" \
 --tag daily --stdin-filename platform.dump --stdin-from-command -- \
 pg_dump --no-password --format=custom --no-owner --no-privileges \
 --schema=public --schema=app --strict-names --enable-row-security
restic --retry-lock 2m check --read-data-subset=1/30 --quiet
# Restic controls encrypted chunk retention. Never add an R2 age-expiration
# rule: an old chunk can still be needed by a retained newer snapshot.
restic --retry-lock 2m forget --host "twelvespec-${BACKUP_PROJECT_REF}" --tag daily \
 --group-by host,paths --keep-within 30d --prune --quiet
echo 'Encrypted daily backup and 30-day retention completed.'
