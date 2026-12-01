#!/usr/bin/env bash
# Smoke test for a deployed copy of the site: stage after a deploy, or a pull request's Netlify
# preview. It checks that the site, its JavaScript, its page routes and the stage API all answer.
# Usage: scripts/smoke-test.sh [commit sha] [site url] [api url]
# With a sha it first waits for the site to serve that build, which only stage reports. With no
# sha it checks whatever the site serves now.
set -euo pipefail

SHA="${1:-}"
SITE="${2:-https://stage.eventregistrationtool.com}"
API="${3:-https://api.stage.eventregistrationtool.com/eventhub-api/rest}"
# API_CHECK=warn turns a failed stage API check into a warning. A preview uses the stage API, so
# when that API is down the PR didn't cause it.
API_CHECK="${API_CHECK:-fail}"
WAIT_SECONDS="${WAIT_SECONDS:-1800}"
POLL_SECONDS="${POLL_SECONDS:-30}"

fail() {
  echo "::error::$1"
  exit 1
}

fetch() {
  curl -fsS --max-time 30 --retry 3 --retry-all-errors "$@"
}

# Pipeline v2 writes the commit it built on index.html as the x-amz-meta-cru-sha header.
served_sha() {
  curl -fsSI --max-time 30 "${SITE}/" | tr -d '\r' |
    awk 'tolower($1) == "x-amz-meta-cru-sha:" { print $2 }'
}

if [[ -n "${SHA}" ]]; then
  echo "Waiting up to ${WAIT_SECONDS}s for ${SITE} to serve ${SHA}"
  deadline=$((SECONDS + WAIT_SECONDS))
  live=""
  while true; do
    live="$(served_sha || true)"
    [[ "${live}" == "${SHA}" ]] && break
    if ((SECONDS >= deadline)); then
      fail "${SITE} never served ${SHA} (it serves '${live:-nothing}'). Check the Deploy Candidate (v2) run in cru-deploy, or run cru app deploys -n conf-registration-web."
    fi
    sleep "${POLL_SECONDS}"
  done
  echo "Live: ${SITE} is serving ${SHA}"
else
  echo "No sha given, so checking what ${SITE} serves now"
fi

html="$(fetch "${SITE}/")" || fail "GET ${SITE}/ failed"
[[ "${html}" == *"ng-app=confRegistrationWebApp"* || "${html}" == *'ng-app="confRegistrationWebApp"'* ]] ||
  fail "The home page has no ng-app=confRegistrationWebApp, so the app can't start"
echo "OK: the home page loads"

scripts="$(grep -oE 'src="?(vendor|app)\.[0-9a-f]+\.js' <<<"${html}" | sed -E 's/^src="?//' || true)"
[[ "$(wc -l <<<"${scripts}")" -eq 2 && -n "${scripts}" ]] ||
  fail "The home page should load one vendor and one app bundle, found: ${scripts:-none}"
app_js=""
for script in ${scripts}; do
  body="$(fetch "${SITE}/${script}")" || fail "The bundle ${script} did not load"
  [[ "${script}" == app.* ]] && app_js="${body}"
done
[[ "${app_js}" == *"confRegistrationWebApp"* ]] || fail "The app bundle does not define confRegistrationWebApp"
echo "OK: the JavaScript bundles load"

# CloudFront sends unknown paths to index.html so the app can route them. Without that, every
# link or refresh on a page other than the home page is a 404.
fetch -o /dev/null "${SITE}/eventDashboard" || fail "${SITE}/eventDashboard did not load, so page routes are broken"
echo "OK: page routes load"

# The login dialog asks this public endpoint for the Google client id before it shows Google sign-in.
api_problem() {
  if [[ "${API_CHECK}" == "warn" ]]; then
    echo "::warning::$1"
  else
    fail "$1"
  fi
}
if ! google="$(fetch "${API}/auth/google/authorization")"; then
  api_problem "GET ${API}/auth/google/authorization failed"
elif [[ "${google}" != *'"clientId":"'* ]]; then
  api_problem "The stage API did not return a Google client id, so Google sign-in won't show"
else
  echo "OK: the stage API answers and Google sign-in is offered"
fi

echo "Smoke test passed${SHA:+ for ${SHA}}"
