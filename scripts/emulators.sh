#!/usr/bin/env bash
# Runs the Firebase emulators with a "demo-" project, which can never reach the live chat.
# Usage: emulators.sh            keeps running for development
#        emulators.sh "command"  runs a command against them, then stops
set -euo pipefail
cd "$(dirname "$0")/.."

# Without this, functions use another database than the one the rules are loaded into.
export DATABASE_URL="https://demo-aniapps-default-rtdb.firebaseio.com"

# Demo settings, only read for this project. Not real credentials, and written again on every start.
cat > functions/.env.demo-aniapps <<'END'
ANILIST_CLIENT_ID=demo
ANILIST_REDIRECT_URI=https://localhost:4321/anilist
PUSH_PUBLIC_KEY=BH7QNiZyD8nDU96usyMaKzRL3ljzIxH-YUZ7ZtuxzhT3kFWB_Tlf3PjBZrRsKhhduZ57gob_Hn_w6wl4HU0KIN4
PUSH_CONTACT=https://localhost
END

cat > functions/.secret.local <<'END'
ANILIST_CLIENT_SECRET=demo
PUSH_PRIVATE_KEY=Wl8sf12m49lIRh07Wxx0wkrZRzZ0Yh6Kk0iR09VOSrI
END

pnpm --dir functions build
if [[ $# -gt 0 ]]; then
    firebase emulators:exec --project demo-aniapps --only auth,database,functions "$1"
else
    firebase emulators:start --project demo-aniapps --only auth,database,functions
fi
