#!/usr/bin/env bash
# Builds a static copy of the app and publishes it to the gh-pages branch,
# which GitHub Pages serves at https://natvnu.github.io/Al-Futtaim/
#
# Run from the project folder (Git Bash on Windows):  bash scripts/deploy-pages.sh
# Needs: Node.js, and a GitHub sign-in that can push to the repo (gh auth login + gh auth setup-git).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY="$(mktemp -d)"
cd "$ROOT"

echo "Building the static site…"
GITHUB_PAGES=true NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next build

cp -r .next-pages/. "$DEPLOY/"
# public/concierge-demo.html is listed in .gitignore, so it is not published.
rm -f "$DEPLOY/concierge-demo.html"
# Without this file GitHub Pages would hide the _next folder.
touch "$DEPLOY/.nojekyll"

cd "$DEPLOY"
git init -q -b gh-pages
git add -A
git commit -q -m "Publish static site for GitHub Pages (from main $(git -C "$ROOT" rev-parse --short HEAD))"
git push -q -f "$(git -C "$ROOT" remote get-url origin)" gh-pages:gh-pages
rm -rf "$DEPLOY"
echo "Published. GitHub Pages updates https://natvnu.github.io/Al-Futtaim/ within a minute or two."
