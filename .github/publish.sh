#!/usr/bin/env bash
# publish.sh <market>: commits the list of that market to main, where it changed, and nothing else.
set -euo pipefail
file="products-$1.json"
git add -- "$file"
if git diff --cached --quiet; then exit 0; fi
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git commit -m "Danh sách / list: $1" -- "$file"
gh auth setup-git
git pull --rebase origin main
git push origin HEAD:main
