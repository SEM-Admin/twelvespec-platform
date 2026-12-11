#!/usr/bin/env bash
# PostgreSQL 17 tools isolated on the existing Linux CI runner. No host package
# repository or application dependency changes; no database server is started.
set -euo pipefail
umask 077
destination="${1:?Provide a task-local tools directory}"
mkdir -p "$destination"
docker pull postgres:17 >/dev/null
for program in pg_dump pg_restore psql; do
 cat > "$destination/$program" <<EOF
#!/usr/bin/env bash
set -euo pipefail
if [[ "\${PGSSLROOTCERT:-}" == system ]]; then export PGSSLROOTCERT=/etc/ssl/certs/ca-certificates.crt; fi
exec docker run --rm --interactive --network host --read-only \\
 --tmpfs /tmp:rw,noexec,nosuid,size=64m \\
 --volume /etc/ssl/certs:/etc/ssl/certs:ro \\
 --env PGHOST --env PGPORT --env PGUSER --env PGPASSWORD --env PGDATABASE \\
 --env PGSSLMODE --env PGSSLROOTCERT --env PGCONNECT_TIMEOUT --env PGOPTIONS \\
 postgres:17 $program "\$@"
EOF
 chmod 700 "$destination/$program"
done
"$destination/pg_dump" --version
