// Cloud account settings (Firebase). Leave empty to keep the game offline-only (guest account).
// How to fill this in: README, section "Akun cloud (Google & email)".
export const CLOUD = {
  apiKey: 'AIzaSyAN1WKOYIpP_9i0tmQFAjAtSMmyCB3V0Zo',          // Firebase console → Project settings → General → Web API key
  projectId: 'steelfront17',       // Firebase project ID, e.g. 'steelfront-12345'
  googleClientId: '170899483499-vkv1staoh33rr0at0vlvbqddece89vv8.apps.googleusercontent.com',  // Web client ID (…apps.googleusercontent.com) from Authentication → Sign-in method → Google
  // signatures of the Google Play edition as registered in Google Cloud (not secret), current, previous and post-quantum key: named when sign-in fails
  playSha1: ['99:4F:DF:71:98:AC:40:29:F2:CF:E9:D0:76:F8:5C:B6:18:D8:F3:B0', 'AE:27:3E:21:30:B9:97:2F:75:46:ED:A6:4A:35:1A:C0:D3:17:34:86', '2A:5D:79:38:2E:7F:1C:BF:52:A2:2D:9D:06:39:85:4E:45:BC:CA:C5'],
};
