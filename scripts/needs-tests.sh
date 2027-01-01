#!/usr/bin/env bash
# Says whether the last commit changes anything that the tests could notice: true or false.
# Texts, pictures and videos can't break them, unless one is deleted. Whatever isn't listed here counts as code.
set -euo pipefail

changes=$(git diff --name-status --no-renames HEAD^1 HEAD)

harmless=$'^[AM]\t(.*\\.md|LICENSE|preview\\.png|public/.*\\.(png|jpg|webp|svg|ico|mp4|webm)|public/robots\\.txt)$'

if [ -z "$changes" ] || grep -qvE "$harmless" <<< "$changes"; then
    echo true
else
    echo false
fi
