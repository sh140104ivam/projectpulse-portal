#!/bin/sh
set -e

echo "[entrypoint] Applying database schema..."
./node_modules/.bin/prisma db push --skip-generate

if [ "$SEED_ON_START" = "true" ]; then
  echo "[entrypoint] Seeding demo data (skipped automatically if users already exist)..."
  node prisma/seed.js
fi

echo "[entrypoint] Starting API..."
exec node src/server.js
