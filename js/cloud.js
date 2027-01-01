// Cloud account: Firebase Authentication (email/password, Google and Play Games) and a Firestore document per player
// holding the saved progress. Plain REST calls, no SDK: identitytoolkit (sign-in), securetoken (refresh),
// firestore (users/{uid}). Signed-in state (refresh token) lives in localStorage under 'steelfront.auth'.
import { CLOUD } from './cloudcfg.js';

const AKEY = 'steelfront.auth';
// what travels with the account; graphics settings stay per device
export const SYNC_KEYS = ['profile', 'camo', 'paint', 'bushes', 'bushesB', 'tankModel', 'tech', 'upg', 'load', 'rack', 'kinds', 'inv', 'sens', 'invert', 'freeAim', 'autoGun', 'gearMode', 'layout', 'layoutWT', 'hud', 'hudV', 'hudOpacity', 'hudInfo', 'pad', 'vol', 'music', 'voice'];

const ERR = {
  EMAIL_EXISTS: 'Email sudah terdaftar. Pilih "Masuk".',
  EMAIL_NOT_FOUND: 'Email belum terdaftar. Pilih "Daftar".',
  INVALID_PASSWORD: 'Kata sandi salah.',
  INVALID_LOGIN_CREDENTIALS: 'Email atau kata sandi salah.',
  INVALID_EMAIL: 'Format email tidak valid.',
  MISSING_PASSWORD: 'Isi kata sandi.',
  USER_DISABLED: 'Akun ini dinonaktifkan.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Terlalu banyak percobaan. Coba lagi nanti.',
  OPERATION_NOT_ALLOWED: 'Metode login ini belum diaktifkan di Firebase.',
  CONFIGURATION_NOT_FOUND: 'Login belum diaktifkan di Firebase (Authentication → Get started).',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Demi keamanan: keluar, masuk lagi, lalu tekan Hapus akun sekali lagi.',
  TOKEN_EXPIRED: 'Sesi berakhir, silakan masuk lagi.',
  INVALID_REFRESH_TOKEN: 'Sesi berakhir, silakan masuk lagi.',
  PERMISSION_DENIED: 'Server menolak akses (cek aturan Firestore, lihat README).',
};
const msg = code => { const k = String(code || '').split(/[ :]/)[0]; return ERR[k] || (k.startsWith('WEAK_PASSWORD') ? 'Kata sandi minimal 6 karakter.' : 'Gagal: ' + (code || 'jaringan')); };

export class Cloud {
  constructor() {
    try { this.auth = JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch (e) { this.auth = null; }
  }
  get configured() { return !!(CLOUD.apiKey && CLOUD.projectId); }
  get googleReady() { return this.configured && !!CLOUD.googleClientId; }
  get signedIn() { return !!(this.auth && this.auth.refresh); }
  keep() { try { if (this.auth) localStorage.setItem(AKEY, JSON.stringify(this.auth)); else localStorage.removeItem(AKEY); } catch (e) { /* ignore */ } }

  async idt(path, body) {
    let r;
    try { r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${CLOUD.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('Tidak ada koneksi internet.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(msg(j.error && j.error.message));
    return j;
  }
  signed(j, provider) {
    this.auth = { uid: j.localId, email: j.email || '', name: j.displayName || j.fullName || '', provider, id: j.idToken, refresh: j.refreshToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000 };
    this.keep(); return this.auth;
  }
  register(email, password) { return this.idt('signUp', { email, password, returnSecureToken: true }).then(j => this.signed(j, 'email')); }
  login(email, password) { return this.idt('signInWithPassword', { email, password, returnSecureToken: true }).then(j => this.signed(j, 'email')); }
  resetPassword(email) { return this.idt('sendOobCode', { requestType: 'PASSWORD_RESET', email }); }
  // idToken: a Google ID token for the project's web client (Android Credential Manager or Google Identity Services)
  google(idToken) {
    return this.idt('signInWithIdp', { postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`, requestUri: 'http://localhost', returnSecureToken: true, returnIdpCredential: true })
      .then(j => this.signed(j, 'google'));
  }
  // code: one-time server code from Play Games (MainActivity.playGamesCode); same request as Firebase's own SDK sends
  playGames(code, name) {
    return this.idt('signInWithIdp', { postBody: `providerId=playgames.google.com&code=${encodeURIComponent(code)}`, requestUri: 'http://localhost', returnSecureToken: true, returnIdpCredential: true })
      .then(j => this.signed({ ...j, displayName: j.displayName || name }, 'playgames'));
  }
  logout() { this.auth = null; this.keep(); }
  // deletes the saved progress first, then the account itself; if either fails it throws and the player stays signed in
  async deleteAccount() {
    const t = await this.token(); let r;
    try { r = await fetch(this.docUrl(), { method: 'DELETE', headers: { Authorization: 'Bearer ' + t } }); } catch (e) { throw new Error('Tidak ada koneksi internet.'); }
    if (!r.ok && r.status !== 404) { const j = await r.json().catch(() => ({})); throw new Error(msg(j.error && j.error.status)); }
    await this.idt('delete', { idToken: t });
    this.logout();
  }

  async token() {
    const a = this.auth; if (!a) throw new Error('Belum masuk.');
    if (a.id && a.exp - 60000 > Date.now()) return a.id;
    let r;
    try { r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refresh) }); }
    catch (e) { throw new Error('Tidak ada koneksi internet.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = msg(j.error && j.error.message); if (/TOKEN|REFRESH|USER/.test(j.error && j.error.message || '')) this.logout(); throw new Error(e); }
    a.id = j.id_token; a.refresh = j.refresh_token; a.exp = Date.now() + (+j.expires_in || 3600) * 1000; this.keep();
    return a.id;
  }
  docUrl() { return `https://firestore.googleapis.com/v1/projects/${CLOUD.projectId}/databases/(default)/documents/users/${this.auth.uid}`; }
  // -> { data: {...}, savedAt } or null when this account has no save yet
  async load() {
    const t = await this.token(); let r;
    try { r = await fetch(this.docUrl(), { headers: { Authorization: 'Bearer ' + t } }); } catch (e) { throw new Error('Tidak ada koneksi internet.'); }
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(msg(j.error && j.error.status));
    const f = j.fields || {};
    return { data: JSON.parse((f.data && f.data.stringValue) || '{}'), savedAt: +((f.savedAt && f.savedAt.integerValue) || 0) };
  }
  async push(data) {
    const t = await this.token(), now = Date.now(); let r;
    const body = { fields: { data: { stringValue: JSON.stringify(data) }, savedAt: { integerValue: String(now) }, name: { stringValue: String((data.profile && data.profile.name) || '') } } };
    try { r = await fetch(this.docUrl(), { method: 'PATCH', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw new Error('Tidak ada koneksi internet.'); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(msg(j.error && j.error.status)); }
    return now;
  }
}

// Google ID token in a normal browser: Google Identity Services button (loaded only when asked)
export function browserGoogleButton(el, onToken) {
  const go = () => {
    window.google.accounts.id.initialize({ client_id: CLOUD.googleClientId, callback: r => onToken(r.credential), ux_mode: 'popup' });
    window.google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', text: 'signin_with', width: 260 });
  };
  if (window.google && window.google.accounts) return go();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = go;
  s.onerror = () => { el.textContent = 'Tidak bisa memuat login Google (cek koneksi).'; };
  document.head.appendChild(s);
}
