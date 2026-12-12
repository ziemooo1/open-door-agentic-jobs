#!/usr/bin/env bash
# Builds both sites for the hosted subdomains and copies them to the server.
# Needs: ssh access as the host alias "talara-server" (override with DEPLOY_HOST).
# First run on a new server: also copy deploy/nginx/*.conf, see deploy/README.md.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST="${DEPLOY_HOST:-talara-server}"

node tools/configure.mjs production "$@"
npm test

for pair in "website-a:muster-personal" "website-b:opendoor"; do
  dir="${pair%%:*}"; sub="${pair##*:}"
  rsync -rlptz --delete --chmod=Du=rwx,Dgo=rx,Fu=rw,Fgo=r \
    --exclude '*.hocon' --exclude 'README.md' --exclude '_headers' --exclude '.DS_Store' \
    "$dir/" "$HOST:/var/www/$sub.talara-studios.de/"
done
echo "Deployed. Check: npm run check:partner:production"
