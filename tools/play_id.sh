#!/usr/bin/env bash
# The Google Play edition has its own package name (com.steelfront.tank is taken there). Changes the checkout in place:
# only for a throw-away copy such as the CI machine.
set -euo pipefail
cd "$(dirname "$0")/.."
ID=com.k17projectstudio.steelfront
# Play Console > Play Games Services > Configuration > Project ID (digits, not secret). Empty = Play Games sign-in hidden.
GAMES_ID=${GAMES_ID-170899483499}
[ -z "$GAMES_ID" ] || sed -i "s/000000000000/$GAMES_ID/" android/app/src/main/res/values/games.xml
sed -i "s/applicationId = \"com.steelfront.tank\"/applicationId = \"$ID\"/" android/app/build.gradle.kts
sed -i "s/aplikasi Android com\.steelfront\.tank/aplikasi Android $ID/" js/main.js
sed -i "/Login Google gagal{}/s/com\.steelfront\.tank/$ID/g" js/i18n-dict.js
grep -q "applicationId = \"$ID\"" android/app/build.gradle.kts
