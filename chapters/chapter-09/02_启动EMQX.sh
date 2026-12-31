#!/usr/bin/env bash
cd "$(dirname "$0")/platform"
[ -f .env ] || cp .env.example .env
docker compose up -d
docker compose ps
echo "Dashboard: http://127.0.0.1:18083"
