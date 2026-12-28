#!/usr/bin/env bash
# Puts the app on Google Play, on the internal testing track unless told otherwise.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(dirname "$SCRIPT_DIR")"
PLAY_DIR="$SCRIPT_DIR/play-store"
VENV_DIR="$PLAY_DIR/.venv"

BUILD_APP=false
ARGS=()

show_help() {
    cat <<EOF
Usage: $(basename "$0") [OPTIONS]

Options:
  -b, --build             Build the release App Bundle before publishing
  -c, --credentials FILE  Service account JSON key (default: PLAY_SERVICE_ACCOUNT_KEY
                          or scripts/play-store/service-account.json)
  -a, --aab FILE          Another .aab file (default: the one --build makes)
  -n, --notes "TEXT"      Release notes in English only
                          (default: listing/<language>/release_notes.txt, every language)
  -f, --notes-file FILE   The same, from a file
  -t, --track TRACK       internal (default), alpha, beta or production
  -s, --status STATUS     completed (default) or draft. An app that was never published takes only drafts
      --dry-run           Let Google Play check the release without publishing it
  -h, --help              Show this help

Examples:
  ./scripts/publish_internal.sh --build --dry-run
  ./scripts/publish_internal.sh --build
  ./scripts/publish_internal.sh --build -n "Bug fixes"
EOF
}

# Paths given on the command line are relative to where it was run.
absolute() { case "$1" in /*) echo "$1" ;; *) echo "$PWD/$1" ;; esac; }
value() { [ $# -ge 2 ] || { echo "❌ $1 needs a value." >&2; exit 2; }; }

while [ $# -gt 0 ]; do
    case "$1" in
        -b|--build) BUILD_APP=true; shift ;;
        -c|--credentials) value "$@"; ARGS+=(--credentials "$(absolute "$2")"); shift 2 ;;
        -a|--aab) value "$@"; ARGS+=(--aab "$(absolute "$2")"); shift 2 ;;
        -n|--notes) value "$@"; ARGS+=(--notes "$2"); shift 2 ;;
        -f|--notes-file) value "$@"; ARGS+=(--notes-file "$(absolute "$2")"); shift 2 ;;
        -t|--track) value "$@"; ARGS+=(--track "$2"); shift 2 ;;
        -s|--status) value "$@"; ARGS+=(--status "$2"); shift 2 ;;
        --dry-run) ARGS+=(--dry-run); shift ;;
        -h|--help) show_help; exit 0 ;;
        *) echo "❌ Unknown option: $1" >&2; show_help >&2; exit 2 ;;
    esac
done

cd "$APP_DIR"

if [ "$BUILD_APP" = true ]; then
    KEY_FILE="${KINGDOM_KEYSTORE:-android/keystore.properties}"
    if [ ! -f "$KEY_FILE" ]; then
        echo "❌ No signing key at $KEY_FILE. Set KINGDOM_KEYSTORE, see README.md." >&2
        exit 1
    fi
    KINGDOM_KEYSTORE="$(absolute "$KEY_FILE")"
    export KINGDOM_KEYSTORE
    echo "🔨 Building the App Bundle..."
    [ -d node_modules ] || npm ci
    npm run sync
    (cd android && ./gradlew bundleRelease)
fi

if ! "$VENV_DIR/bin/python" -c "import googleapiclient, google.oauth2" 2>/dev/null; then
    echo "📦 Setting up the publishing tools..."
    python3 -m venv "$VENV_DIR"
    "$VENV_DIR/bin/pip" install --quiet -r "$PLAY_DIR/requirements.txt"
fi

exec "$VENV_DIR/bin/python" "$PLAY_DIR/publish_to_play_store.py" ${ARGS[@]+"${ARGS[@]}"}
