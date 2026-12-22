#!/usr/bin/env bash
set -euo pipefail

if [[ ! -f wrangler.jsonc ]]; then
  echo "Run this script from the project root."
  exit 1
fi

if grep -q "REPLACE_WITH_YOUR_D1_DATABASE_ID" wrangler.jsonc; then
  echo "Set your D1 database_id in wrangler.jsonc first."
  exit 1
fi

npm install
npx wrangler d1 execute voluum-link-monitor --remote --file=./schema.sql
npx wrangler deploy
