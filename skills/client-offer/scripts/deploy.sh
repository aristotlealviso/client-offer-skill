#!/bin/bash
# Put a built offer on a private, unlisted Netlify draft link. Never production.
# usage: deploy.sh <offer-dir> <netlify-site-id> [alias]
#   <offer-dir> holds offer.html and <Name>-offer.pdf from build.mjs
#   alias defaults to "offer"; the link is https://<alias>--<project>.netlify.app
set -euo pipefail

DIR="${1:?offer folder (holds offer.html and the PDF)}"
SITE_ID="${2:?Netlify project id}"
ALIAS="${3:-offer}"
NETLIFY="${NETLIFY_BIN:-netlify}"

case "$ALIAS" in
  prod|production|main|master) echo "Refusing alias '$ALIAS': draft links only." >&2; exit 1 ;;
esac
[ -f "$DIR/offer.html" ] || { echo "No offer.html in $DIR. Run build.mjs first." >&2; exit 1; }
PDF="$(ls "$DIR"/*-offer.pdf 2>/dev/null | head -1)"
[ -n "$PDF" ] || { echo "No *-offer.pdf in $DIR. Run build.mjs first." >&2; exit 1; }
grep -qi 'name="robots"[^>]*noindex' "$DIR/offer.html" || { echo "noindex meta tag missing in offer.html." >&2; exit 1; }

# Deploy from a clean copy so nothing else in the folder ships (offer.json, check images).
OUT="$(mktemp -d "${TMPDIR:-/tmp}/client-offer.XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
cp "$DIR/offer.html" "$OUT/index.html"
cp "$PDF" "$OUT/"
printf 'User-agent: *\nDisallow: /\n' > "$OUT/robots.txt"
printf '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n' > "$OUT/_headers"

"$NETLIFY" deploy --no-build --dir "$OUT" --site "$SITE_ID" --alias "$ALIAS" 2>&1 | grep -i -E "draft url|error" || true

URL="$("$NETLIFY" api getSite --data "{\"site_id\":\"$SITE_ID\"}" 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin)["name"])' 2>/dev/null || true)"
[ -n "$URL" ] || { echo "Deployed, but could not read the project name to check the link. Check it by hand." >&2; exit 0; }
LINK="https://$ALIAS--$URL.netlify.app"
echo "link:  $LINK"
echo "page:  $(curl -s -o /dev/null -w '%{http_code}' "$LINK/")"
echo "pdf:   $(curl -s -o /dev/null -w '%{http_code}' "$LINK/$(basename "$PDF")")"
echo "robots header: $(curl -sI "$LINK/" | grep -i '^x-robots-tag' | tr -d '\r' || echo MISSING)"
echo "production URL: $(curl -s -o /dev/null -w '%{http_code}' "https://$URL.netlify.app/") (404 means nothing is public there; 200 is fine only if the client's site is already live on this project)"
