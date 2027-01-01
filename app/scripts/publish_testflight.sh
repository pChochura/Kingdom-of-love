#!/usr/bin/env bash
# Builds the iPhone app and puts it on TestFlight. See --help.
set -euo pipefail
exec node "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/app-store/release.mjs" "$@"
