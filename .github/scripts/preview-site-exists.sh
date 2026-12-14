#!/usr/bin/env bash
# Exits 0 if the bunny site exists, 1 if it doesn't, and 2 if bunny can't be
# asked (no or bad API key, outage), so that callers stop instead of guessing.
set -euo pipefail

site="${1:?usage: preview-site-exists.sh <site name>}"

if [ -z "${BUNNYNET_API_KEY:-}" ]; then
	echo "::error::Add the repository secret BUNNYNET_API_KEY to manage previews." >&2
	exit 2
fi

if ! sites=$(pnpm dlx "$BUNNY_CLI" sites list --output json < /dev/null); then
	echo "::error::Could not list the bunny sites." >&2
	exit 2
fi

jq -e --arg site "$site" 'any(.[]; .name == $site)' <<< "$sites" > /dev/null
