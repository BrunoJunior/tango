#!/usr/bin/env bash
# Publishes dist/ as a single fresh commit force-pushed to the gh-pages branch.
# DEPLOY_REMOTE overrides the target repository, to dry-run against a local bare repo. The origin/main check still applies.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree is dirty: commit or stash first, so only committed code is published." >&2
  exit 1
fi

if [ "$(git branch --show-current)" != "main" ]; then
  echo "Not on main: only merged code is published." >&2
  exit 1
fi

git fetch --quiet origin main
if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo "main differs from origin/main: pull or push first, so the published code is the shared one." >&2
  exit 1
fi

remote="${DEPLOY_REMOTE:-$(git remote get-url origin)}"
source_commit="$(git rev-parse --short HEAD)"

# Not `npm run lint`: its --fix would change the tree about to be published.
npx eslint .
npm run reference-data # generated/ is git-ignored; unit tests import it
npm test

# The e2e web server runs `npm run build`, so dist/ is the build that was just tested.
npm run test:e2e

# A throwaway repository inside dist/ (git-ignored): the working tree and local branches stay untouched.
trap 'rm -rf dist/.git' EXIT
git -C dist init --quiet --initial-branch=gh-pages
git -C dist add --all
git -C dist commit --quiet --message "Deploy ${source_commit}"
git -C dist push --force "$remote" gh-pages

echo "Deployed ${source_commit} to https://$(cat dist/CNAME)/"
