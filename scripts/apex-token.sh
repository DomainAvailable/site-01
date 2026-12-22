#!/usr/bin/env bash
# Binds the bare domain to the production Static Web App (first run only) and prints the token
# that proves ownership. The release workflow passes the token to Bicep, which puts it in DNS.
#
# This is a script because a Bicep binding waits for the DNS record, and Bicep cannot read the
# token that the record needs.
#
#   scripts/apex-token.sh <resource-group> <static-web-app> <domain>
set -euo pipefail
rg=$1 app=$2 domain=$3

field() {
  az staticwebapp hostname show -g "$rg" -n "$app" --hostname "$domain" --query "$1" -o tsv 2>/dev/null || true
}

if [ -z "$(field status)" ]; then
  echo "Binding $domain to $app" >&2
  az staticwebapp hostname set -g "$rg" -n "$app" --hostname "$domain" \
    --validation-method dns-txt-token --no-wait --output none >&2
fi

token=''
for _ in $(seq 1 24); do
  token=$(field validationToken)
  if [ -n "$token" ] || [ "$(field status)" = Ready ]; then break; fi
  sleep 5
done

# Azure may drop the token once the domain is valid. Keep the one already in DNS.
if [ -z "$token" ]; then
  token=$(az network dns record-set txt show -g "$rg" -z "$domain" -n '@' \
    --query '(TXTRecords || txtRecords)[].value[]' -o tsv | grep -v '=' | head -n 1 || true)
fi

if [ -z "$token" ] && [ "$(field status)" != Ready ]; then
  echo "No ownership token for $domain" >&2
  exit 1
fi
echo "$token"
