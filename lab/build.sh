#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
sed -e '/^import /d' -e '/^export { AGE/d' -e 's/^export async function/async function/' -e 's/^export function/function/' functions/_admin-auth.js functions/_turso.js functions/api/db.js lab/preview.mjs
