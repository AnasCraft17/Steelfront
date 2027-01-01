#!/usr/bin/env python3
"""Upload a signed AAB to Google Play and release it on one track (Google Play Developer API v3).

  play_upload.py <package> <file.aab> <track> <notes.json>

PLAY_SERVICE_ACCOUNT holds the JSON key of a service account invited in the Play Console. Nothing changes in Play until the
final commit, so a failure half-way leaves the app as it was. PLAY_API / PLAY_TOKEN replace server and login in the test."""
import json, os, sys, urllib.error, urllib.request

API = os.environ.get('PLAY_API', 'https://androidpublisher.googleapis.com')


def token():
    if os.environ.get('PLAY_TOKEN'):
        return os.environ['PLAY_TOKEN']
    from google.auth.transport.requests import Request
    from google.oauth2 import service_account
    c = service_account.Credentials.from_service_account_info(json.loads(os.environ['PLAY_SERVICE_ACCOUNT']), scopes=['https://www.googleapis.com/auth/androidpublisher'])
    c.refresh(Request())
    return c.token


class Refused(Exception):
    pass


def main(pkg, aab, track, notes):
    tok, base = token(), f'/androidpublisher/v3/applications/{pkg}/edits'

    def call(method, path, body=None, raw=None):
        data = raw if raw is not None else None if body is None else json.dumps(body).encode()
        if method == 'POST' and data is None:
            data = b''
        q = urllib.request.Request(API + path, data, {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/octet-stream' if raw is not None else 'application/json'}, method=method)
        try:
            with urllib.request.urlopen(q, timeout=300) as r:
                return json.loads(r.read() or b'{}')
        except urllib.error.HTTPError as e:
            t = e.read().decode('utf8', 'replace')
            try:
                t = json.loads(t)['error']['message']
            except (ValueError, KeyError, TypeError):
                pass
            step = 'membuka aplikasi' if path == base else 'mengunggah bundle' if '/bundles' in path else 'mengatur jalur ' + track if '/tracks/' in path else 'mengirim rilis' if ':commit' in path else 'membaca listing'
            raise Refused(f'saat {step}, {e.code}: {t[:600]}') from None

    with open(aab, 'rb') as f:
        bundle = f.read()
    for n in (1, 2, 3):  # a lost connection: once more from the start (an edit that was never committed leaves nothing behind)
        try:
            E = f"{base}/{call('POST', base, {})['id']}"
            code = call('POST', f'/upload{E}/bundles?uploadType=media', raw=bundle)['versionCode']
            break
        except OSError as e:  # timeouts and broken connections; what Google itself refuses is a Refused
            if n == 3:
                raise Refused(f'koneksi terputus tiga kali: {e}') from None
            print(f'Google Play: koneksi terputus ({e}), dicoba lagi.', flush=True)
    with open(notes, encoding='utf8') as f:
        N = json.load(f)
    langs = [l['language'] for l in call('GET', f'{E}/listings').get('listings', [])]  # Play refuses notes in other languages
    rn = [{'language': l, 'text': N.get(l.split('-')[0], N['en'])} for l in langs]

    def release(status):
        call('PUT', f'{E}/tracks/{track}', {'track': track, 'releases': [{'versionCodes': [str(code)], 'status': status, 'releaseNotes': rn}]})
        try:
            call('POST', f'{E}:commit')
        except Refused as e:
            if 'changesNotSentForReview' not in str(e):
                raise
            call('POST', f'{E}:commit?changesNotSentForReview=true')
            print('::warning::Google Play: tekan "Kirim untuk ditinjau" di Play Console (Ringkasan publikasi).')

    def report():  # only reads: what every track holds now, and for which countries (testers see nothing when theirs is missing)
        R = f"{base}/{call('POST', base, {})['id']}"
        for t in call('GET', f'{R}/tracks').get('tracks', []):
            rel = ', '.join(f"{'/'.join(x.get('versionCodes', [])) or '-'} {x.get('status')}" for x in t.get('releases', [])) or 'kosong'
            try:
                c = call('GET', f"{R}/countryAvailability/{t['track']}")
                land = f"{len(c.get('countries', []))} negara{' + sisanya' if c.get('restOfWorld') else ''}, Indonesia {'ya' if any(x.get('countryCode') == 'ID' for x in c.get('countries', [])) else 'TIDAK'}"
            except Refused:
                land = 'negara tidak terbaca'
            print(f"Jalur {t['track']}: {rel} ({land})")
        call('DELETE', R)

    try:
        release('completed')
        print(f'Google Play: versionCode {code} dirilis di jalur "{track}".')
    except Refused as e:
        if 'draft app' not in str(e):  # an app that was never released only takes drafts
            raise
        release('draft')
        print(f'::warning::Google Play: versionCode {code} disimpan sebagai DRAF di jalur "{track}", karena aplikasi belum pernah dirilis. Rilis sekali secara manual di Play Console.')
    try:
        report()
    except Exception as e:  # the release is out already: a report that fails must not turn it red
        print(f'Laporan jalur tidak terbaca: {e}')


if __name__ == '__main__':
    try:
        main(*sys.argv[1:5])
    except Refused as e:
        sys.exit(f'::error::Google Play menolak: {e}')
