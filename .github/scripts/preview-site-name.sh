#!/usr/bin/env bash
# Prints "name=<bunny site name>" for a branch, for $GITHUB_OUTPUT.
#
#   feat/variant-gradients-victor  ->  name=ftf-feat-variant-gradients-victor-fbcc6a
#
# Lowercase letters, digits and hyphens, shortened if long. The hash of the full
# branch name keeps branches apart that read the same afterwards (feat/foo and
# feat-foo, or Fix/X and fix/x).
set -euo pipefail

branch="${1:?usage: preview-site-name.sh <branch>}"
prefix="ftf-"
max=40 # bunny adds "sites-" and "-xxxxxx"; this keeps the hostname short

slug=$(printf '%s' "$branch" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//')
hash=$(printf '%s' "$branch" | sha256sum | cut -c1-6)
name="$prefix$slug"
name="${name:0:$((max - 7))}"

echo "name=${name%-}-$hash"
