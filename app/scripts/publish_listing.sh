#!/usr/bin/env bash
# Sends the store listing (texts and pictures) to Google Play. Only checks it unless --commit is given.
set -euo pipefail
PLAY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/play-store"
exec "$PLAY_DIR/python.sh" "$PLAY_DIR/push_listing.py" "$@"
