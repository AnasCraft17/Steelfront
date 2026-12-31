// Why Play Games sign-in failed, in words the player or the owner can act on. r: what MainActivity.playGamesCode reports
// ({ step, code, err, pkg, sha1, app }); sha: the signatures registered with Google. Returns { text, detail }
export function playGamesFail(r, sha) {
  r = r || {}; const other = sha && r.sha1 && ![].concat(sha).includes(r.sha1);
  const text = r.step === 'gms' ? 'Layanan Google Play di HP ini belum siap. Perbarui Layanan Google Play, lalu coba lagi.'
    : r.code === 7 || r.code === 26506 ? 'Tidak ada koneksi internet ke Google. Periksa jaringan, lalu coba lagi.'
      : other ? 'Tanda tangan aplikasi ini belum didaftarkan di Google. Kirim gambar layar ini ke pembuat game.'
        : r.step === 'code' ? 'Akun Play Games sudah masuk, tetapi Google menolak memberi kode login. Kredensial "Server game" di Play Console belum benar. Kirim gambar layar ini ke pembuat game.'
          : r.app === false ? 'Pasang aplikasi Google Play Games dari Play Store, buka sekali untuk membuat profil, lalu coba lagi.'
            : 'Play Games tidak mengizinkan akun ini masuk. Buka aplikasi Google Play Games sekali untuk membuat profil. Selama masa pengujian, akun ini juga harus terdaftar sebagai penguji Play Games.';
  return { text, detail: [r.step, r.err, r.pkg, r.sha1].filter(Boolean).join(' · ').slice(0, 260) };
}
