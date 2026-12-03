#!/bin/sh
set -e

node dist/src/migrate.js
exec node dist/src/main.js
