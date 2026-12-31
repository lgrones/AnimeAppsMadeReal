#!/usr/bin/env bash
# Runs the Firebase emulators with a "demo-" project, which can never reach the live chat.
# Usage: emulators.sh            keeps running for development
#        emulators.sh "command"  runs a command against them, then stops
set -euo pipefail
cd "$(dirname "$0")/.."

# Without this, functions use another database than the one the rules are loaded into.
export DATABASE_URL="https://demo-aniapps-default-rtdb.firebaseio.com"

# Demo settings, only read for this project. Not real credentials.
[[ -f functions/.env.demo-aniapps ]] || printf 'ANILIST_CLIENT_ID=demo\nANILIST_REDIRECT_URI=https://localhost:4321/anilist\n' > functions/.env.demo-aniapps
[[ -f functions/.secret.local ]] || echo 'ANILIST_CLIENT_SECRET=demo' > functions/.secret.local

pnpm --dir functions build
if [[ $# -gt 0 ]]; then
    firebase emulators:exec --project demo-aniapps --only auth,database,functions "$1"
else
    firebase emulators:start --project demo-aniapps --only auth,database,functions
fi
