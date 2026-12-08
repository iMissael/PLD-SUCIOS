#!/bin/sh
# Crea una base por SOFOM (BASES_SOFOM="socios_a socios_b"). Solo corre la primera vez, con el volumen vacío; para
# agregar una SOFOM después: docker compose exec postgres createdb -U postgres socios_c
set -e
for base in $BASES_SOFOM; do
  echo "Creando la base $base"
  createdb -U "$POSTGRES_USER" "$base"
done
