#!/usr/bin/env bash
#
# Publishes the signed release APK to the OCI web host, from a machine that already
# has SSH access to it.
#
# NOTE: that is usually NOT this one. The web host authorises the SSH_DEPLOY_KEY held
# in GitHub Actions, not workstation keys, so the normal path is
# .github/workflows/publish-apk.yml — build and sign here, attach the APK to a GitHub
# release, then dispatch that workflow. See its header. This script stays for the case
# where a machine has been granted host access directly.
#
#   npm run android:apk                       # build + sign (needs ~/.secrets/cribbage-android)
#   WEB_HOST=user@host npm run android:publish
#
# The APK goes to two places on the host:
#
#   /srv/cribbage/downloads/   persistent, survives web deploys. The deploy workflow
#                              copies this into every new release dir before flipping
#                              the `current` symlink.
#   /srv/cribbage/current/     the live release, so the download link works right away
#                              instead of after the next push to main.
#
# Releases are `rsync --delete` targets, which is the whole reason the persistent copy
# exists — without it the APK would vanish the next time main deployed.

set -euo pipefail

APK="android/app/build/outputs/apk/release/app-release.apk"
REMOTE_NAME="cribbage.apk"
REMOTE_ROOT="/srv/cribbage"
SSH_OPTS=(-o StrictHostKeyChecking=accept-new)

if [[ -z "${WEB_HOST:-}" ]]; then
  echo "error: WEB_HOST is not set (expected user@host, the same value as the" >&2
  echo "       WEB_HOST GitHub secret used by .github/workflows/deploy.yml)." >&2
  exit 1
fi

if [[ ! -f "$APK" ]]; then
  echo "error: $APK not found — run 'npm run android:apk' first." >&2
  exit 1
fi

# Refuse to publish an unsigned APK. It downloads fine and then fails to install,
# which is a miserable thing to debug from a phone.
APKSIGNER="$(ls -1 "${ANDROID_HOME:-$HOME/android-sdk}"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1 || true)"
if [[ -n "$APKSIGNER" ]]; then
  if ! "$APKSIGNER" verify "$APK" >/dev/null 2>&1; then
    echo "error: $APK is not signed. Check ~/.secrets/cribbage-android/keystore.properties." >&2
    exit 1
  fi
  echo "signature ok"
else
  echo "warning: apksigner not found, skipping signature check" >&2
fi

VERSION="$(git describe --tags --always --dirty)"
SIZE="$(du -h "$APK" | cut -f1)"
echo "publishing $APK ($SIZE, $VERSION) to $WEB_HOST"

ssh "${SSH_OPTS[@]}" "$WEB_HOST" "mkdir -p $REMOTE_ROOT/downloads"
rsync -az --progress -e "ssh ${SSH_OPTS[*]}" \
  "$APK" "$WEB_HOST:$REMOTE_ROOT/downloads/$REMOTE_NAME"

# current/ is a symlink to the live release dir, so this lands inside that dir.
ssh "${SSH_OPTS[@]}" "$WEB_HOST" \
  "cp -a $REMOTE_ROOT/downloads/$REMOTE_NAME $REMOTE_ROOT/current/$REMOTE_NAME"

echo "done — /$REMOTE_NAME and /download.html are live"
