#!/usr/bin/env bash
set -euo pipefail
umask 077
destination="${1:?Provide a task-local executable path}"
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
curl --fail --silent --show-error --location --proto '=https' \
  https://github.com/restic/restic/releases/download/v0.20.0/restic_0.20.0_linux_amd64.bz2 -o "$archive"
printf '%s  %s\n' 0ccd9fa7885074a24603b051e01bf9bd8b5e45d6a1791e9d9887e9e9372107f7 "$archive" | sha256sum --check --status
mkdir -p "$(dirname "$destination")"
bzip2 -dc "$archive" > "$destination"
chmod 700 "$destination"
"$destination" version
