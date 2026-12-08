#!/bin/sh
# Migraciones, datos de prueba la primera vez (SEMBRAR=true y base sin usuarios) y arranque.
set -e

node node_modules/typeorm/cli.js migration:run -d dist/migrations/data-source.js

if [ "$SEMBRAR" = "true" ]; then
  set +e
  node docker/base-vacia.js
  estado=$?
  set -e
  case "$estado" in
    0)
      echo "Base ${DB_NAME} vacía: cargando el admin y los datos de prueba"
      node dist/seeds/seed-admin.js
      node dist/seeds/seed-data.js
      ;;
    1) echo "Base ${DB_NAME} con datos: no se siembra" ;;
    *) exit 1 ;;
  esac
fi

exec node dist/main.js
