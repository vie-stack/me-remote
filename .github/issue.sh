#!/usr/bin/env bash
# issue.sh <title> <file>: keeps one issue of that title. Opened or updated with the file's text, and closed once the file is empty.
set -euo pipefail
export TITLE="$1"
number=$(gh issue list --state open --app github-actions --limit 100 --json number,title --jq 'map(select(.title == env.TITLE)) | .[0].number // empty')
if [ -s "$2" ]; then
  if [ -n "$number" ]; then gh issue edit "$number" --body-file "$2"; else gh issue create --title "$TITLE" --body-file "$2"; fi
elif [ -n "$number" ]; then
  gh issue close "$number" --comment "Không còn gì cần xem. / Nothing needs a look any more."
fi
