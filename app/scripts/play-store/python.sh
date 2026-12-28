#!/usr/bin/env bash
# Runs Python with Google's library, and sets it up the first time.
set -euo pipefail
PLAY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_DIR="$PLAY_DIR/.venv"

if ! "$VENV_DIR/bin/python" -c "import googleapiclient, google.oauth2" 2>/dev/null; then
    echo "📦 Setting up the publishing tools..."
    python3 -m venv "$VENV_DIR"
    "$VENV_DIR/bin/pip" install --quiet --disable-pip-version-check -r "$PLAY_DIR/requirements.txt"
fi

exec "$VENV_DIR/bin/python" "$@"
