#!/usr/bin/env bash
# Binds a subdomain to the production Static Web App (first run only) and waits until it is ready.
# The CNAME record must exist first. Why this is not in Bicep: docs/infrastructure.md, "Domains".
#
#   scripts/bind-www.sh <resource-group> <static-web-app> <hostname>
set -euo pipefail
rg=$1 app=$2 host=$3

status() {
  az staticwebapp hostname show -g "$rg" -n "$app" --hostname "$host" --query status -o tsv 2>/dev/null || true
}

if [ -z "$(status)" ]; then
  echo "Binding $host to $app"
  az staticwebapp hostname set -g "$rg" -n "$app" --hostname "$host" \
    --validation-method cname-delegation --no-wait --output none
fi

for _ in $(seq 1 36); do
  s=$(status)
  if [ "$s" = Ready ]; then echo "$host is ready"; exit 0; fi
  sleep 5
done
# The site can still deploy: it also answers on its Azure name.
echo "::warning::$host is not ready yet (${s:-no status}). Run scripts/check-domain.ps1 later."
