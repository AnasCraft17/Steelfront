#!/usr/bin/env bash
# Checks the three Google Play secrets (KS, PW, PLAY_SERVICE_ACCOUNT) before anything is built. Names the wrong one, never prints a value.
bad=0; no() { echo "::error::$1"; bad=1; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if ! printf '%s' "$KS" | base64 -di > "$T/k.jks" 2>/dev/null; then no "PLAY_KEYSTORE_BASE64 tidak utuh (${#KS} huruf). Salin ulang seluruh isi file, dari huruf pertama sampai terakhir."
else
  o=$(keytool -list -keystore "$T/k.jks" -storepass:env PW -alias upload 2>&1) || case "$o" in
    *"password was incorrect"*|*"at least 6"*) no "PLAY_KEYSTORE_PASSWORD salah (${#PW} huruf). Salin hanya tulisan setelah storePassword= tanpa spasi.";;
    *) no "PLAY_KEYSTORE_BASE64 bukan kunci upload yang benar (${#KS} huruf).";;
  esac
fi
python3 - <<'P' || no "PLAY_SERVICE_ACCOUNT bukan isi file JSON akun layanan yang utuh. Salin dari { sampai }."
import json, os, sys
try:
    d = json.loads(os.environ['PLAY_SERVICE_ACCOUNT'])
    ok = d['type'] == 'service_account' and d['client_email'] and d['private_key'].strip().endswith('-----END PRIVATE KEY-----')
except Exception:
    ok = False
sys.exit(0 if ok else 1)
P
[ $bad = 0 ] && echo "Ketiga rahasia Google Play benar."
exit $bad
