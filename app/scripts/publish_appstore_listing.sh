#!/usr/bin/env bash
# Sends the store listing (texts and pictures) to the App Store. Only shows what would change unless --commit is given.
set -euo pipefail
exec node "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/app-store/listing.mjs" "$@"
