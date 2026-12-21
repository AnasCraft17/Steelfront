# Steel Front — Simulator Tempur Tank M1 Abrams

Game 3D tank berbasis web (Three.js r160, JavaScript modular tanpa build step) yang bisa dibungkus menjadi APK Android lewat proyek `android/`.

## Status jujur fitur

| Area | Status | Catatan |
|---|---|---|
| Model M1 Abrams asli (GLB Anda) | Berfungsi | Mesh tunggal dipecah saat runtime menjadi hull, turret, mantlet, laras, 18 roda/sprocket/idler, track kiri & kanan. Tekstur & warna vertex asli dipertahankan. |
| Fisika kendaraan | Berfungsi | Massa 62 t, mesin 1.100 kW, transmisi 4 maju + 2 mundur (otomatis/manual), gaya traksi per track, hambatan gulir per jenis permukaan, gaya gravitasi di lereng, hambatan belok Bekker, steering regeneratif (pivot ±40°/s), rem, suspensi pegas-peredam per roda (14 titik sampling), pitch/roll akibat percepatan & belokan, tenggelam jika air > 1,6 m. |
| Turret & meriam | Berfungsi | Turret 360° 40°/s, elevasi −9° s/d +20°, stabilizer (bisa rusak), recoil laras, fire control: superelevasi otomatis dari laser rangefinder. |
| Balistik | Berfungsi | Gravitasi + drag kuadratik, waktu terbang nyata (APFSDS ±1,26 s ke 2 km), tracer, pantulan dari tanah. |
| Armor & penetrasi | Berfungsi | 14 pelat (ketebalan per sisi, pelat miring, armor berjarak/skirt), ricochet berdasar sudut, HEAT dilemahkan armor berjarak, HE meledak di luar, spall ke modul internal. |
| Kerusakan modular | Berfungsi | 12 modul internal + 4 eksternal: kru (4), mesin, transmisi, 2 tangki BBM, amunisi lambung, rak bustle dengan panel blow-off, sungsang, penggerak turret, optik, laras, track kiri/kanan. Track putus, laras bengkok, turret terlempar saat amunisi meledak, kebakaran + pemadam, pergantian kru, perbaikan track darurat. Tidak ada HP tunggal. |
| Lingkungan hancur | Berfungsi | ±12.000 blok struktural dengan analisis tumpuan (runtuh bertahap), jembatan bisa runtuh, pohon tumbang, pagar, mobil sipil & tangki BBM meledak, puing rigid-body dengan pool. |
| Tata letak kontrol | Berfungsi | Gaya War Thunder Mobile: minimap kiri atas, tombol kamera kanan atas, stik tetap kiri bawah, TEMBAK + MG + SIGHT + LASER kanan bawah, pemilih peluru + pemadam di tengah bawah. Tombol tetap bisa dipindah. |
| Kamera & interior | Berfungsi (interior 2D) | Orang ketiga, sight penembak (3x/10x, thermal malam), komandan, pengemudi (panel instrumen, setir T-bar), pengisi (rak amunisi), kamera bebas. Model GLB tidak memiliki interior 3D, jadi interior digambar sebagai panel 2D. |
| Audio | Berfungsi | SFX Anda: mesin diesel (loop, pitch mengikuti RPM), track, meriam (dari .aiff), senapan mesin. Disintesis: ledakan, benturan logam, ricochet, isi ulang, motor turret, angin, hujan. Audio 3D + delay kecepatan suara + filter interior. |
| Mode | Berfungsi | Latihan, Jelajah bebas, Misi tempur, Bertahan hidup, Kampanye 3 misi. |
| Grafis | Berfungsi | Preset Very Low–Ultra + 10 pengaturan individual, batas FPS. |
| Kontrol | Berfungsi | Joystick sentuh, pad bidik, 14 tombol yang bisa dipindah, sensitivitas, keyboard+mouse, gamepad dengan remap. |
| Multiplayer LAN & online | **Belum** | Lihat bagian Multiplayer. Tidak ada multiplayer palsu. |
| Login Google | **Kode siap, belum diuji** | Jembatan Play Games Services v2 ada di `MainActivity.kt`; butuh konfigurasi Play Console Anda. |
| APK | **Belum di-build** | Lingkungan pengembangan saya tidak memiliki Android SDK dan tidak punya akses internet untuk mengunduhnya. Proyek Gradle disiapkan; ikuti panduan di bawah. |

Lagu "Black Out Days" (Phantogram) yang Anda kirim **tidak** dimasukkan ke game karena berhak cipta; gunakan menu Pengaturan → Musik latar untuk memutar file musik dari perangkat sendiri.

## Struktur

```
index.html            UI, menu, HUD, import map
js/main.js            boot, loop, kamera, mode, garasi, menu
js/tank.js            pemisahan model, fisika, armor, modul, kru
js/ballistics.js      proyektil, dampak, fire-control solver
js/world.js           blok struktural, runtuhan, pohon, pagar, mobil, jembatan, puing
js/terrain.js         heightfield 1,6 km, permukaan, jalan, sungai, bioma
js/ai.js              AI musuh (LOS, rute sungai, sudut armor, lead)
js/fx.js              partikel GPU, kilatan, tracer, decal
js/audio.js           audio 3D
js/input.js           sentuh, keyboard/mouse, gamepad
js/hud.js             sight, panel interior, diagram kerusakan, minimap
assets/               model GLB (juga versi base64 .js untuk hosting web) dan audio
android/              proyek Android (WebView + Play Games)
tools/prepare_android.sh
```

## Menjalankan di PC

```
npx serve .        # lalu buka http://localhost:3000
```
(Harus lewat server lokal; membuka index.html langsung dari file tidak memuat modul ES.)

## Build APK otomatis di cloud (tanpa PC)

Repo ini berisi `.github/workflows/build-apk.yml`. Setelah isi folder ini di-push ke repositori GitHub, GitHub Actions akan:
1. mengunduh Three.js r160 dan menyalin game ke aset Android,
2. mem-build `app-debug.apk` (sudah ditandatangani debug, langsung bisa dipasang) dan `.aab` rilis yang belum ditandatangani,
3. menaruh keduanya di tab **Actions → run terbaru → Artifacts** (`SteelFront-apk`).

Di HP: unduh artifact, ekstrak zip-nya, buka `app-debug.apk`, izinkan "pasang dari sumber ini".

## Build APK manual

Prasyarat: Android Studio (Ladybug atau lebih baru) atau JDK 17 + Android SDK 35, Node.js 18+.

1. `bash tools/prepare_android.sh` — menyalin game ke `android/app/src/main/assets/www` dan menyertakan Three.js r160 secara lokal (APK berjalan offline).
2. Buka folder `android/` di Android Studio, tunggu sinkronisasi Gradle.
3. Debug APK: **Build → Build APK(s)**, atau `./gradlew assembleDebug` → `app/build/outputs/apk/debug/app-debug.apk`.
4. Rilis: buat keystore (`keytool -genkey -v -keystore steelfront.jks -alias steelfront -keyalg RSA -keysize 2048 -validity 10000`), isi `android/keystore.properties`:
   ```
   storeFile=../steelfront.jks
   storePassword=...
   keyAlias=steelfront
   keyPassword=...
   ```
   lalu `./gradlew assembleRelease` (APK) atau `./gradlew bundleRelease` (AAB untuk Play Store).

Konfigurasi: package `com.steelfront.tank`, minSdk 26 (Android 8.0), orientasi landscape, layar selalu menyala, imersif. Ukuran perkiraan: ±12 MB.

Catatan: ganti `game_services_project_id` di `res/values/games.xml` sebelum build, atau hapus dependency Play Games jika belum memakai login.

## Konfigurasi Login Google (Play Games Services v2)

1. Google Play Console → buat aplikasi dengan package `com.steelfront.tank`.
2. **Play Games Services → Setup and management → Configuration** → buat project Games baru.
3. Tambah **credential Android**: masukkan package name dan **SHA-1** sertifikat:
   - debug: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`
   - rilis: SHA-1 dari keystore Anda, dan jika memakai Play App Signing, SHA-1 dari halaman **App integrity**.
   Ini otomatis membuat OAuth client di Google Cloud.
4. Salin **Project ID** (angka) ke `res/values/games.xml`.
5. Tambahkan akun tester di **Testers** selama status draft.
6. Di game, menu **Akun** menampilkan tombol "Masuk dengan Google Play Games" (hanya di aplikasi Android). ID & nama pemain disimpan di profil lokal. Password Google tidak pernah disentuh aplikasi.
7. Cloud save: aktifkan **Saved Games** di konfigurasi, lalu gunakan `PlayGames.getSnapshotsClient()` untuk menyimpan JSON profil (`localStorage` key `steelfront.v1`). Bagian ini belum ditulis.

Akun tamu tetap tersedia dan bekerja offline.

## Multiplayer — yang dibutuhkan

Belum diimplementasikan. Versi web di dalam Claude diblokir dari semua koneksi jaringan, sehingga tidak bisa diuji di sini.

Yang sudah disiapkan di kode: input tank terpisah dari simulasi (`tank.input`), simulasi berlangsung dengan langkah tetap 60 Hz, dan `tank.serialize()` menghasilkan snapshot ringkas.

Rencana yang realistis:

- **LAN / hotspot Wi-Fi**: satu HP menjadi host otoritatif. Penemuan room lewat UDP broadcast/NSD di sisi Kotlin (`NsdManager`), transport lewat WebSocket server kecil di host (misal Ktor/Java-WebSocket di dalam APK), diteruskan ke JS lewat jembatan seperti `Bridge`. Host menjalankan fisika, balistik, kerusakan, dan kehancuran blok. Klien mengirim input dan menerima snapshot 20–30 Hz (posisi, sudut turret, modul) plus event (tembakan, blok hancur dengan id blok). World generator bersifat deterministik (seed tetap), jadi hanya id blok yang perlu dikirim.
- **Online**: server Node.js otoritatif yang menjalankan modul `tank.js`/`ballistics.js`/`world.js` yang sama (tanpa render). Bisa memakai Colyseus untuk room, matchmaking, private/public room, dan reconnect. Hosting VPS 2 vCPU ±US$10–20/bulan untuk puluhan room kecil. Leaderboard & statistik dengan Postgres atau Firebase. Identitas dari ID Play Games yang diverifikasi di server (server-side access code).
- Split-screen tidak disarankan di HP karena render ganda memotong FPS kira-kira setengah.

## Kontrol

Sentuh (gaya War Thunder Mobile): stik kiri bawah untuk jalan, geser bagian kanan layar untuk membidik, TEMBAK besar di kanan bawah dengan MG, SIGHT, ZOOM, LASER di sekitarnya, REM dekat stik. Tengah bawah: diagram kerusakan, 4 slot peluru (ketuk = pilih peluru berikut, ketuk lagi = isi ulang dengan peluru itu) dan PEMADAM. Kanan atas: KAMERA, INTERIOR, MESIN. Tata letak bisa diatur di Pengaturan.

Keyboard: W/S gas, A/D belok, Spasi rem, mouse/panah bidik, klik kiri tembak, klik kanan/Shift sight, 1–4 amunisi, Q ganti amunisi, R isi ulang, L laser, Z zoom, C kamera, V interior, M senapan mesin, F mesin, G/T gigi (mode manual), X pemadam, Esc jeda.

Gamepad (mapping standar, bisa diubah): stik kiri jalan, stik kanan bidik, RT tembak, LT sight/zoom, RB MG, LB amunisi, A kamera, B rem, X isi ulang, Y interior, Start jeda.

## Cara bermain efektif

Di sight penembak, tekan LASER untuk mengukur jarak. Komputer tembak akan menaikkan laras sesuai jarak, lalu tembak. APFSDS untuk tank, HEAT untuk sisi/belakang, HE untuk bangunan dan merusak track/optik, SMOKE untuk menutup pandangan AI. Depan turret M1 tahan APFSDS musuh, jadi hadapkan bagian depan ke musuh.

## Pengujian yang sudah dilakukan

Simulasi dijalankan headless di Node.js dengan pengganti Three.js yang akurat secara matematika: pembangkitan medan & dunia, pemisahan model, akselerasi (0–32 km/j ±7 s), belok pivot dan belok sambil jalan, stabilizer, jembatan, sungai (tenggelam), jalur dangkal, duel penetrasi di berbagai sudut dan jenis amunisi, AI vs pemain, runtuhan bangunan dan jembatan, serta seluruh mode lewat `main.js` dengan DOM palsu tanpa exception. Render WebGL nyata dan audio belum diuji di sesi ini.
