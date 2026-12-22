# Steel Front — Simulator Tempur Tank M1 Abrams

**⬇ Unduh APK Android (selalu versi terbaru):** https://anascraft17.github.io/Steelfront/download.html  
Link file langsung: https://github.com/AnasCraft17/Steelfront/releases/download/apk-latest/SteelFront.apk  
Main di browser: https://anascraft17.github.io/Steelfront/

Game 3D tank berbasis web (Three.js r160, JavaScript modular tanpa build step) yang bisa dibungkus menjadi APK Android lewat proyek `android/`.

## Status jujur fitur

| Area | Status | Catatan |
|---|---|---|
| Model M1 Abrams baru (OBJ Anda) | Berfungsi (diuji di browser) | Garasi › **Model tank**: "M1 Abrams (model baru)" (bawaan untuk tank pemain) atau "M1 Abrams (klasik)". `tools/convert_m1b.mjs` mengubah `tools/src/m1b/m1abrams.obj` + `.mtl` menjadi `assets/models/m1b_glb.js`: dipindah ke rangka model game (panjang sama dengan model klasik), dipecah menjadi hull, turret (+2 senapan mesin atap), mantlet (+coax), laras, 7 roda jalan + sprocket + idler per sisi, track kiri/kanan, dan 9 panel rok per sisi (dibangun ulang dengan profil rok asli, tiap panel kotak tertutup). Warna dari MTL (cat badan diganti tan gurun netral agar kamuflase bekerja) ditambah weathering prosedural (aus, bintik, debu dari bawah). Track: 87 mata rantai terpisah per sisi; shader menggeser tiap link ke posisi link berikutnya sesuai jarak tempuh track, jadi rantai terlihat berjalan, plus defleksi suspensi. Profil per model (stasiun roda, pivot turret/laras, moncong, sight, coax, armor `PLATES_B`, modul `MODULES_B`) membuat semua fisika, balistik dan kerusakan (track putus & terurai, roda copot, rok lepas/hancur, turret terlempar, lubang turret ring) berlaku di model baru. Tidak ada fender atas terpisah di model ini (sponson menutup track). Model dikirim dalam co-op/PvP agar pemain lain melihat model yang sama. Tank AI tetap memakai model klasik. Versi "destroyed" dari file Anda tidak dipakai langsung karena kerusakan di game dibuat dinamis (posisinya berbeda setiap kali). |
| Model M1 Abrams asli (GLB Anda) | Berfungsi | Animasi roda & track: 14 roda jalan dengan suspensi per roda (±20 cm mengikuti tanah), sprocket & idler berputar, tekstur track bergerak sesuai kecepatan tiap sisi, dan bagian bawah track melentur mengikuti naik-turun roda. Mesh tunggal dipecah saat runtime menjadi hull, turret, mantlet, laras, 18 roda/sprocket/idler, track kiri & kanan. Tekstur & warna vertex asli dipertahankan. |
| Fisika kendaraan | Berfungsi | Massa 62 t, turbin gas dengan kurva torsi (8.200 N·m saat stall), lag spool, torque converter, transmisi powershift (otomatis/manual), torsi sprocket → gaya traksi; HUD menampilkan km/j, gigi, rpm dan torsi mesin. 0–32 km/j ±6,5 s, kecepatan puncak ±65 km/j. Transmisi gaya traksi per track, hambatan gulir per jenis permukaan, gaya gravitasi di lereng, hambatan belok Bekker, steering regeneratif (pivot ±40°/s), rem, suspensi pegas-peredam per roda (14 titik sampling), pitch/roll akibat percepatan & belokan, tenggelam jika air > 1,6 m. |
| Suspensi | Berfungsi (diuji di browser) | Torsion bar per roda: tiap roda jalan (7 per sisi) adalah pegas + peredam yang memikul sebagian lambung (±1,25 Hz, redaman ±35 %, amblas statis ±15 cm, langkah naik 38 cm, turun 18 cm, bump stop). Gerak naik-turun, pitch dan roll lambung dihitung dari jumlah gaya semua roda: lambung mengayun melewati gundukan, mendongak saat menggas (±1°), menukik saat mengerem, miring ke luar saat belok, dan amblas di sisi yang rodanya copot. Roda naik cepat dan turun lebih lambat (rebound), berayun di lengan trailing ±0,5 m. Berlaku di kedua model M1. |
| Turret & meriam | Berfungsi | Turret 360° 40°/s (bidikan diukur dari poros turret, jadi turret tidak bergetar saat laras ditekan ke bawah sampai mentok), elevasi −9° s/d +20°, stabilizer (bisa rusak), recoil realistis (laras mundur ±0,33 m dalam 30 ms lalu kembali halus; badan tank terayun di suspensi menjauhi arah meriam lalu teredam; terdorong sedikit ke belakang), asap tembakan (cincin asap dan semburan ke samping laras, asap tipis keluar dari laras & bore evacuator beberapa detik), fire control: superelevasi otomatis dari laser rangefinder. |
| Balistik | Berfungsi | Gravitasi + drag kuadratik, waktu terbang nyata (APFSDS ±1,26 s ke 2 km), tracer, pantulan dari tanah. |
| Armor & penetrasi | Berfungsi | 20 pelat (ketebalan per sisi, pelat miring, armor berjarak/skirt 9 panel per sisi, fender atas 3 pelat per sisi), ricochet berdasar sudut, HEAT dilemahkan armor berjarak, HE meledak di luar, spall ke modul internal. |
| Celah & belakang | Berfungsi (diuji, `tests/t11_weak.mjs`) | Armor belakang lebih tipis (lambung 32 mm, turret 60 mm, bustle 30 mm, kisi mesin 25 mm). Peluru yang tembus lewat belakang atau celah hampir tidak kehilangan energi: menembus lebih dalam (+2 modul) dengan serpihan lebih luas & lebih kuat, jadi lebih sering melumpuhkan/menghancurkan tank. **Celah**: pelat depan bawah (170 mm), celah turret ring di dasar turret (150 mm depan, 60 belakang), celah kiri/kanan mantlet (230 mm), palka pengemudi (70–90 mm), kisi mesin — dibandingkan 575–800 mm di sekitarnya. APFSDS & HEAT tembus di semua celah, HE tidak. Terlihat di garasi › Inspeksi armor. |
| Kerusakan modular | Berfungsi | 12 modul internal + 4 eksternal: kru (4), mesin, transmisi, 2 tangki BBM, amunisi lambung, rak bustle dengan panel blow-off, sungsang, penggerak turret, optik, laras, track kiri/kanan. Track putus sepenuhnya: rantai terbuka di titik yang tertembak lalu terurai lurus di tanah di belakang tank (bagian bawah di belakang titik putus tetap di tempat, sisanya ditarik keluar terbalik, dengan animasi ±1,5 detik); roda yang kena hantaman ikut rusak (HP per roda): bila hancur, roda jalan/sprocket/idler itu copot dari lengannya sebagai benda lepas yang terlempar, berputar dan menggelinding di tanah, dan track di sisi itu ikut lepas. Poros putar tiap roda dihitung dari lingkaran yang paling cocok dengan bentuk rodanya (bukan dari batas kotak yang miring), dan potongan mata rantai / guide horn yang menempel di roda dipindah ke track, jadi roda berputar simetris tanpa goyang. Panel skirt (bagian asli dari model tank, 9 kotak per sisi, dipotong tepat di garis sambungan hitamnya, jadi tiap kotak lepas sendiri) terlepas utuh dan terlempar ketika ditembak, atau hancur menjadi beberapa pecahan + serpihan kecil bila kena tembakan berat (HEAT, HE dekat); armor sisi itu hilang sampai tank baru. **Fender atas** di atas track (3 pelat per sisi; model aslinya membiarkan track atas terbuka dari atas) juga bisa terlepas atau hancur jadi pecahan bila tertembak. Di belakang skirt dan fender ada dinding lambung tetap, jadi sisi tank tetap tertutup walau skirt/fender sudah lepas. Atap lambung, dek depan (palka & periskop pengemudi di depan turret) dan dek mesin (kisi-kisi di belakang turret) adalah bagian lambung, jadi tidak ikut berputar bersama turret. Bantalan track yang di model asli menempel di badan tank (di sekitar sprocket/idler, sisi dalam dan bawah track) kini ikut track, jadi saat track putus tidak ada sisa rantai yang tertinggal di roda. Atap lambung di bawah turret punya **lubang turret ring** (lubang gelap dengan bibir cincin dan bearing race baja) yang terlihat setelah turret terlempar; cincin gigi turret dari model ikut terlempar bersama turret, laras bengkok, turret terlempar saat amunisi meledak, kebakaran + pemadam, pergantian kru, perbaikan track darurat (20 detik diam), **repair kit** (2 per tank, +1 tiap gelombang; tombol REPAIR / H: 8 detik diam, memperbaiki semua modul non-kru dan memasang ulang track beserta roda yang copot; kru, skirt dan fender tidak bisa dipulihkan). Kerusakan yang terlihat (track, roda, skirt, fender) ikut tersinkron di multiplayer. Tidak ada HP tunggal. |
| Rak amunisi | Berfungsi (diuji, `tests/t12_rack.mjs`) | Seperti M1A1: rak **bustle** turret (30 peluru, di balik pintu anti-ledakan) dan rak **lambung** (10). Garasi › Rak amunisi: atur jumlah tiap jenis di bustle dan lambung. Pengisi mengambil dari bustle (normal); bila jenis itu habis di bustle, diambil dari lambung (±2,2x lebih lama, pesan "Isi dari rak lambung"). Saat tank diam dan tidak sedang mengisi, pengisi memindah 1 peluru per 5 detik dari lambung ke bustle. Bustle terkena: meledak ke atas lewat panel blow-off, kru selamat, **semua peluru bustle hilang**, peluru lambung tersisa. Lambung terkena: peluang meledakkan seluruh tank naik sesuai jumlah peluru di sana (0 peluru = aman). Tombol peluru di HUD: angka besar = bustle (+1 di meriam), "·n" = sisa di lambung. |
| Toko & kredit | Berfungsi (diuji di browser) | Menu › **Toko**. Kredit (Kr) didapat tiap pertempuran: 150 + 250/kill + 40/tembus + 500 menang (+60/gelombang di bertahan); latihan & bebas tidak memberi kredit. Akun lama mulai dengan 1.500 Kr. Barang: Kit perbaikan (400), Tabung pemadam (250), Kotak P3K (350: pulihkan 1 kru KO/terluka dalam 6 s, tombol P3K / V), Tabung Halon cadangan (300: pemadam otomatis terisi lagi), Sabuk MG (120: +800 peluru coax otomatis saat habis). Barang disimpan di gudang; tiap pertempuran tank membawa maks 3/3/2/1/2 di atas perlengkapan standar (2 kit, 2 pemadam), perlengkapan standar dipakai dulu, dan hanya yang terpakai berkurang dari gudang. Bisa dijual setengah harga. Tersimpan & ikut akun cloud. |
| Lingkungan hancur | Berfungsi | ±14.000 blok struktural dengan analisis tumpuan (runtuh bertahap). Bangunan bertekstur (bata, plester, beton) dengan jendela kaca, kusen, pintu, lantai antar tingkat, atap pelana genteng + cerobong, atau atap datar dengan parapet, AC dan tangki air. Puing berbentuk bongkahan tidak hilang: setelah jatuh menjadi reruntuhan permanen di tanah; bagian dinding besar pecah saat menghantam tanah; debu tebal yang bertahan beberapa detik. Jembatan bisa runtuh, pohon tumbang, pagar, mobil & tangki BBM meledak. |
| Bangunan model (hancur) | Berfungsi (diuji di browser) | 27 bangunan model low-poly dari paket CC0 (Kenney *City Kit Industrial* + *Warehouse building, low poly*), digabung `tools/build_industrial.mjs` menjadi `assets/models/industrial.glb` (1,7 MB, 18 model: 12 jenis pabrik/kantor, tangki BBM besar, menara air, cerobong, 2 kontainer, gudang). Menggantikan 5 tabung BBM lama di kawasan industri (barisan tangki BBM, menara air, cerobong), plus deretan pabrik, kontainer & gudang di industri, gudang/bengkel/kontainer di pangkalan, dan ±8 pabrik/kantor di pinggir kota. Warna model dibuat netral (beton/karat) dan diberi noda/guratan cuaca. **Hancur**: tiap bangunan dipotong per lantai (±4,5 m) dan per ±5 m (20–60 bongkahan); segitiga model dipotong tepat di bidang grid, jadi dinding tinggi dan kaki menara ikut terbelah per lantai. Bongkahan dirender dua sisi (tidak tembus pandang saat pecah). Peluru/ledakan mengurangi hp bongkahan yang kena (dan sedikit tetangganya). Tumpuan dihitung per lantai dari bawah: bongkahan berdiri di atas bongkahan di bawahnya, atau tergantung di antara ≥2 tetangga yang berdiri; selain itu jatuh. Bongkahan yang jatuh pecah saat menyentuh tanah (serpihan + debu) lalu terbenam di puing. Bila ±55% hilang atau lantai dasar banyak hancur, bangunan ambruk berurutan lantai demi lantai (pancake) dengan awan debu tebal, dan meninggalkan **gundukan puing** yang tumbuh selama runtuh dan bisa dilewati tank (ikut ketinggian tanah). **Menara air & cerobong**: lantai yang patah membuat seluruh bagian di atasnya tumbang sebagai satu badan ke arah sisi yang patah (berayun dari titik patah), lalu hancur saat menghantam tanah (menara air menumpahkan air). Tangki BBM besar meledak dan terbakar. Bangunan menghalangi pandangan AI, peluru dan tank selama masih berdiri; terlihat di minimap. MG hanya menggores. Belum tersinkron di co-op/PvP (kerusakan bangunan model lokal). |
| Mobil realistis (low-poly) | Berfungsi (diuji di browser) | 24 mobil di peta memakai 12 mobil jalanan low-poly CC0 karya Kayque Rotondo (hatchback, coupe, wagon, minivan; ±3.100 segitiga, proporsi mobil asli, material cat/kaca/krom/ban terpisah). `tools/build_cars.mjs` menggabung 12 model ke `assets/models/cars.glb` (850 KB, kompresi meshopt; dekoder three.js ikut disalin oleh `tools/prepare_android.sh`). Mobil yang meledak/terlindas jadi bangkai hangus hitam, kacanya pecah. Menggantikan model mint.gg versi 0.1.46 yang rusak bentuknya setelah disederhanakan. |
| Rumah ambruk bertahap | Berfungsi (diuji di browser) | Tembok lantai dasar menopang rumah. Bila sisa tembok lantai dasar ≥50 % rumah tetap berdiri (hanya berlubang). Di bawah 50 % seluruh bagian atas ambruk: makin banyak tembok tersisa makin lama rumah melorot dulu (debu & kerikil berjatuhan, hingga ±4 detik) lalu runtuh perlahan (hingga ±8 detik) mulai dari sisi yang paling hancur; bila hampir habis, langsung ambruk cepat. Pecahan tidak lagi tertinggal melayang di udara (dulu pecahan tertua dibekukan di tempat saat wadah pecahan penuh) dan tidak terlempar terlalu jauh. |
| Fisika ala War Thunder | Berfungsi (diuji di node + browser) | **Peluru:** penetrasi APFSDS & MG dihitung dari kecepatan saat mengenai sasaran setelah hambatan udara (rumus de Marre, ~v^1,43): 720 mm di moncong, 683 di 1 km, 648 di 2 km, 614 di 3 km; HEAT tetap 600 mm di semua jarak. Ricochet berupa peluang seperti WT: APFSDS 0 % di bawah 75°, 50 % di ±78,5°, pasti di atas 82°; HEAT 66–80°; MG 45–65°; pelat sangat tipis (<12 mm) tidak bisa memantulkan APFSDS (overmatch). Sebaran meriam bertambah saat tank melaju, saat turret berputar, dan tanpa stabilisator. **Handling:** gas dilepas = tank meluncur dengan engine braking ±1,2 m/s² (dulu langsung berhenti); belok tajam di kecepatan tinggi = track kehilangan cengkeraman, tank understeer dan bergeser ke samping (lebih parah di lumpur/rumput); tabrakan antar tank berdasarkan massa dan momentum (3 lingkaran per lambung), tank yang menabrak bisa mendorong tank lain. Tes: `tests/t13_wt.mjs`. |
| Tank AI model baru | Berfungsi (diuji di browser) | Semua tank musuh AI (pertempuran, survival, kampanye, latihan) memakai model tank baru (model b, GLB pengguna) dengan cat musuh. Bila model b gagal dimuat, kembali ke M1 Abrams klasik. |
| APK tidak lagi "debuggable" | Dibangun di CI | APK dari CI tetap ditandatangani kunci tetap `android/debug.keystore` (jadi terpasang sebagai pembaruan, tanpa hapus aplikasi), tetapi tidak lagi ditandai debuggable dan kini memakai tanda tangan v1 + v2. Tujuannya menghindari pesan "Aplikasi tidak terinstal" dari pemindai keamanan sebagian HP (dilaporkan di Xiaomi); belum bisa diuji langsung di HP Xiaomi. |
| Logo & ikon baru | Dibangun di CI | Logo Steel Front dari pengguna, ditambah bendera Merah Putih yang berkibar di antena tank. Dipakai sebagai ikon aplikasi (semua kepadatan layar + ikon adaptif Android 8+) serta di layar pembuka dan menu utama (`assets/ui/logo.webp`). |
| Pintu & jendela tidak melayang | Berfungsi (diuji di browser) | Pintu, kaca, bingkai, dan ambang jendela kini terikat ke semua blok tembok di sekeliling bukaannya (atas dan kiri-kanan, untuk pintu juga balok di atasnya). Begitu salah satu hancur, pintu/jendela itu ikut pecah, jadi tidak ada lagi pintu atau kaca yang berdiri sendiri di udara. |
| Langit realistis, awan & sunflare | Berfungsi (diuji di browser) | Langit fisik (Preetham) dikalibrasi ulang: dulu tampak putih pucat di bawah exposure pertempuran, kini biru pekat di zenit dan pucat di cakrawala. Lapisan awan prosedural (`js/skyfx.js`) di ketinggian ±1,5 km bergerak pelan; tepi awan bersinar di sisi matahari, kemerahan saat pagi/sore, makin tebal dan kelabu saat mendung/hujan. Sunflare (silau, garis cahaya, pantulan lensa segi enam dan cincin) mengikuti arah matahari di layar, memudar di tepi layar, dan hilang saat matahari tertutup bukit, gedung, atau pohon (diperiksa 4× per detik), juga saat malam/mendung/hujan. Bukan Unreal Engine 5: game ini tetap Three.js/WebGL di Android. |
| Pohon low-poly | Berfungsi (diuji di browser) | Cemara dan pohon rindang memakai model low-poly Kenney Nature Kit (CC0; `tools/build_trees.mjs` → `js/treegeo.js`): 64–180 segitiga per tajuk, shading bersudut, warna hijau alami (bukan hijau toska kartun aslinya). Tetap bisa ditabrak/ditembak sampai tumbang, dan tetap bergoyang tertiup angin. |
| Roda jalan realistis & halus | Berfungsi (diuji di browser) | 14 roda jalan (kedua model tank) dibuat ulang secara prosedural: diameter asli M1 ±635 mm (model lama ±0,83 m sehingga roda nyaris bertumpuk), 48 segmen keliling (halus), roda kembar dengan celah untuk gigi pemandu track, ban karet hitam, piringan cekung yang dicat sewarna lambung, tutup hub dan 8 baut. Roda duduk di permukaan dalam track, tetap berputar, punya suspensi, dan bisa lepas saat terkena tembakan. |
| HUD | Berfungsi | Minimalis gaya War Thunder: teks tanpa panel, nama mode muncul di awal lalu hilang sendiri setelah ±4 detik, tanpa pesan saat ganti kamera, minimap halus (berputar mulus tiap frame), **kompas** gaya FPS di atas layar (arah mata angin U/TL/T/TG/S/BD/B/BL dan derajat bergeser sesuai arah kamera, tanda hijau = arah laras), telemetri kecepatan/gigi/rpm/torsi, **lingkaran status tank** ala War Thunder (tank dari atas, turret berputar sesuai arah sebenarnya, arah kamera, kru & modul diwarnai hijau/kuning/merah sesuai kerusakan, kru tewas disilang, STAB, API), crosshair dengan busur isi ulang. Keterangan hit ke musuh singkat dan kecil di atas layar (hasil + maks. 2 modul rusak, mis. "Tembus · Mesin, Transmisi"), tidak menutupi bidikan; tembakan meleset tidak ditampilkan. **HUD Kustom** (menu Jeda dan Pengaturan): seret elemen mana pun (tombol, joystick, minimap, telemetri, bar amunisi, judul misi, tombol jeda), ubah ukuran & opasitas, sembunyikan, opasitas global, reset. |
| Kamera | Berfungsi | Hanya dua: orang ketiga dan mode aim (sight penembak 3x/10x, thermal malam). Tombol KAMERA / SIGHT / C / Shift berpindah di antara keduanya. Sight penembak tanpa masker hitam keras: tepi layar menggelap halus (efek vignette). Reticle meniru sight utama MBT: garis hitam tergores (menyala merah di thermal), tiang tebal di kiri/kanan/bawah, garis tipis yang terputus di sekitar titik bidik, skala mil untuk lead dan tanda holdover di bawah titik bidik (jarak tanda menyesuaikan zoom). Di mode aim, lingkaran posisi barrel (dengan busur isi ulang) ikut tampil, jadi terlihat ke mana laras sebenarnya mengarah selagi turret masih berputar menyusul bidikan. Asap laras saat menembak di mode aim dibuat tipis dan hilang dalam <1 detik (tanpa debu tanah dan asap sisa) agar tidak menghalangi pandangan. Garasi: X-ray armor memakai bentuk model tank asli, tiap sisi diwarnai sesuai ketebalan armor (biru tipis → merah tebal). |
| Audio | Berfungsi | Suara track prosedural (AudioWorklet): dentang tiap mata rantai (0,19 m) dengan resonansi logam, gemuruh roda, kerikil di tanah lunak, decit saat belok; berbeda di aspal/beton vs tanah/lumpur; mp3 lama sebagai cadangan. Mesin: rekaman nyata mesin diesel tank Leopard 2A4 (idle `engine_idle.ogg` dan saat berjalan `engine_run.ogg`, dibuat loop mulus, di-crossfade dan di-pitch sesuai RPM). Track: rekaman nyata rantai tank berderak (`track_rattle.ogg`, kecepatan putar mengikuti laju tank, lebih keras saat menanjak/di permukaan keras) dengan suara track sintetis di bawahnya untuk detail permukaan & decit belok. Rekaman mesin Anda (`engine_loop.wav`) masih ada di repo tapi tidak dipakai lagi. **BGM**: daftar putar acak bertema perang — menu/garasi: 2 lagu (mars militer, *Laments of the War*), pertempuran: 4 lagu orkestra perang (*The Enemy Marches*, *War Theme*, *Wasteland Showdown*, *The Tread of War*); saat satu lagu habis, lagu berikutnya diputar (tidak sama dua kali berturut-turut), dan tiap pertempuran baru mulai dari lagu berikutnya. Lagu baru diseragamkan kerasnya (-16 LUFS) (volume lebih pelan agar suara tank tetap jelas), berganti dengan crossfade; bisa dimatikan di Pengaturan › Audio › *Musik bawaan*; bila Anda memilih file musik sendiri, BGM bawaan berhenti. Putaran turret: rekaman motor listrik planetary untuk putaran turret tank (`turret_motor.ogg`, loop 8 detik yang mulus, CC0, lorefold di Freesound #607310): saat mulai berputar pitch naik dari rendah (motor berakselerasi), volume & pitch mengikuti kecepatan putar turret/elevasi, dan saat turret berhenti setelah berputar terdengar suara motor melambat sampai diam (`turret_stop.ogg`, dari rekaman yang sama). File lama Anda `turret_loop.wav` masih ada di repo tapi tidak dipakai lagi. SFX Anda: meriam (dari .aiff). Senapan mesin: rekaman asli satu tembakan M240 (`mg_shot.ogg`, CC0), diputar sekali per peluru, jadi suaranya berhenti begitu tembakan berhenti (file lama Anda `mg_short.mp3`/`mg_burst.mp3` berisi rentetan ±1,7 detik dan tidak dipakai lagi, tetap ada di repo). SFX rekaman nyata (CC0, `assets/audio/sfx/`, ~580 KB): hantaman peluru ke armor (benturan baja berat di-pitch rendah + dentang + dentuman badan, tambah ledakan teredam saat tembus), ricochet (benturan + denting + desis peluru memantul), peluru masuk tanah, ledakan (crunch + dentuman frekuensi rendah + hujan kerikil, besar/kecil), runtuhan beton/kayu, percikan air, siklus isi ulang di dalam turret (tuas & blok breech terbuka → peluru meluncur masuk & terkunci → breech menutup keras), komponen/track jatuh, perpindahan gigi. Tiap suara diacak dari beberapa variasi + pitch acak supaya tidak berulang sama. Bila file gagal dimuat, versi sintesis lama dipakai. **Kerusakan tank sendiri**: dentuman baja berat terdengar dari dalam lambung (rekaman CC0 craigsmith *Several Big Metal Hits*, di-pitch turun & diredam) + serpihan berderak (xkeril *Big falling debris*) + dentuman badan, menggantikan bunyi bip sintetis lama (`assets/audio/sfx/dmg_1..4.ogg`). **Suara kru (intercom)**: rekaman suara radio militer CC0 (dipotong, diberi EQ intercom, `assets/audio/voice/`, ~190 KB) — "Enemy spotted" saat musuh baru terlihat, "Target confirmed" saat tembakan tembus, "That is confirmed" saat musuh hancur, "We are under heavy fire / meeting heavy resistance" saat kita terkena, "Reloading" setelah menembak, "Affirmative / Roger that" saat ganti peluru atau mulai repair, "Standing by / On position" saat tank siap. Satu kalimat sekali jalan (yang lebih penting memotong yang kurang penting), dengan jeda minimum agar tidak cerewet; bisa diatur di Pengaturan › Audio › *Suara kru* (Aktif/Pelan/Mati). Disintesis: angin, hujan. Audio 3D + delay kecepatan suara + filter interior. Saat aplikasi masuk latar belakang (home, pindah aplikasi, layar mati) semua suara berhenti dan pertempuran di-pause; suara kembali saat dilanjutkan. |
| Senapan mesin coax vs track | Berfungsi (diuji di browser) | Peluru MG 7,62 mm (AP, tembus ±14 mm) yang mengenai track yang terbuka (depan/belakang/bawah, tidak tertutup pelindung samping) merusak mata rantai sedikit demi sedikit: ±70 peluru (kira-kira satu siklus panas MG) memutus track. Roda jalan tidak ikut rusak oleh MG; pelindung samping dan armor tetap menahan MG. Laporan muncul tiap 25% kerusakan track. |
| Cat kamuflase | Berfungsi (diuji di browser) | Garasi › **Cat kamuflase**: pola polos, bercak (woodland), digital, garis, serpihan; 6 palet siap pakai atau 3 warna sendiri, plus ukuran pola. Dicat lewat shader (detail tekstur tetap terlihat), melapisi badan, turret, rok samping, roda jalan dan idler/sprocket; rantai tidak dicat. Tersimpan otomatis (ikut akun cloud). Belum tersinkron di co-op/PvP. **Warna** mengikuti cat sungguhan (NATO tiga warna, tan CARC, urban, salju) dan tampil apa adanya (tekstur hanya menambah detail terang/gelap, ada bintik halus & sedikit pudar di atas), lampu garasi diperbaiki agar tidak gelap. **Kecocokan medan**: garasi menampilkan persentase kecocokan cat dengan tiap jenis medan; di pertempuran tanah di sekitar tank (radius 12 m) dibandingkan dengan warna cat — cat yang cocok membuat AI baru melihat Anda dari jarak hingga 45% lebih dekat dan bereaksi lebih lambat, selama tank diam dan tidak menembak (saat bergerak efeknya kecil, saat menembak hilang). |
| Rok samping depan | Berfungsi (diuji di browser) | Rok samping kini memanjang menutupi roda idler depan sampai pelindung lumpur dengan tepi bawah miring seperti tank asli; ikut lepas bersama panel rok paling depan. |
| Semak kamuflase | Berfungsi (diuji di browser) | Garasi › **Semak kamuflase**: "+ Tambah semak" lalu ketuk titik mana saja di badan atau turret tank untuk memasang semak (maks. 24); ketuk semak untuk memilih, seret untuk memindah ke mana saja di permukaan tank, atur ukuran, putaran dan bentuk (4 variasi), hapus satu atau semua. Tersimpan otomatis (ikut akun cloud) dan terpasang di tank Anda di semua mode. Tiap semak = gumpalan daun di tengah + 16–20 dahan potongan yang menjulur ke segala arah dan melengkung ke bawah (seperti dahan asli yang ditaruh di tank), dari atlas tekstur foto ranting cemara & daun CC0 (ambientCG), dengan bayangan daun. **Efek ke AI**: jarak AI melihat tank Anda berkurang sesuai seberapa tertutup sisi yang menghadap AI itu (hingga −85%). Bila sisi yang menghadap AI tertutup rapat semak, tank Anda diam dan tidak menembak/menembakkan senapan mesin selama 6 detik terakhir, AI tidak melihat Anda sama sekali (kecuali dari jarak < 40 m); AI juga tidak tahu posisi Anda: ia mencari di sekitar tebakan kasar atau di tempat terakhir melihat Anda, dan turretnya tidak mengarah ke Anda. Menembak membuka posisi; bergerak membuat semak kurang efektif. Belum tersinkron di co-op/PvP (pemain lain tidak melihat semak Anda). |
| Mode | Berfungsi | Latihan, Jelajah bebas, Misi tempur, Bertahan hidup, Kampanye 3 misi, Co-op, PvP tim. |
| Grafis | Berfungsi | Medan dengan splat tekstur (rumput, tanah, aspal, beton, batu) + variasi makro, rumput 3D GPU, pohon pinus & daun bergoyang angin, air dengan normal map bergerak, langit/kabut yang disetel ulang, pasca-proses (color grading, bloom, SMAA, oklusi ambien di Ultra). Culling: blok, dekorasi, pohon, pagar dan medan dibagi per sel/ubin sehingga yang di luar pandangan kamera atau di luar jarak pandang tidak digambar; rumput di belakang kamera tidak digambar. Preset Very Low–Ultra + 13 pengaturan individual (termasuk **Partikel bangunan**: Mati / Sedikit / Penuh — "Mati" untuk HP low end: blok hancur hanya menyisakan debu kecil, tanpa serpihan dan puing), batas FPS. Very Low memakai "Mati", Low "Sedikit". |
| Culling | Berfungsi | Partikel asap/api yang sangat dekat ke kamera memudar dalam 1–4 m dan ukurannya dibatasi, agar tidak menjadi kotak besar yang menutup layar. Semua objek yang tidak terlihat di layar disembunyikan dan muncul lagi begitu masuk pandangan (frame yang sama, tanpa jeda): sel bangunan/pohon/pagar/dekorasi, puing permanen (kini dibagi sel 40 m), serpihan yang beterbangan, pohon tumbang, tank lain, turret yang terlempar, part/armor/track yang lepas, dan rumput (dibagi 36 petak, hanya petak dalam pandangan yang digambar). Objek di belakang kamera juga keluar dari pass bayangan, kecuali bila bayangannya jatuh ke area yang terlihat (dihitung dari arah matahari), jadi bayangan tidak hilang. Simulasi tetap berjalan untuk objek tersembunyi. Untuk memeriksanya di perangkat: Pengaturan › Grafis › **Debug culling**. Pilihan **3D**: kamera pengamat di atas-belakang pemain menampilkan frustum kamera pemain sebagai piramida kuning, objek yang digambar tampil normal, dan objek yang disembunyikan tampil sebagai wireframe biru tembus pandang (hanya untuk tampilan debug ini). Pilihan **Peta 2D**: peta dari atas di sekitar kamera (kerucut pandangan, arah bayangan, tiap sel bangunan/pohon/rumput/puing/tank/part: hijau = digambar, merah = disembunyikan) plus FPS, draw call, segitiga per frame dan jumlah digambar/disembunyikan per kategori. **Sembunyikan objek di luar layar** = Mati mematikan culling untuk perbandingan. Ukuran di kota (mode Combat, arah pandang sama): 337 → 184 draw call, 1,42 jt → 0,58 jt segitiga per frame; pass bayangan 203 rb → 36 rb segitiga. |
| Kontrol | Berfungsi | Joystick sentuh, pad bidik, 13 tombol yang bisa dipindah, sensitivitas, keyboard+mouse, gamepad dengan remap. |
| Multiplayer LAN | Berfungsi (diuji di browser) | Co-op 2–10 pemain melawan gelombang musuh, atau PvP tim Biru vs Merah 2–20 pemain; jumlah maksimum dipilih host. Di Android: Wi-Fi/hotspot yang sama, room ditemukan otomatis (UDP broadcast) atau lewat IP. Di browser: lewat relay `tools/coop-relay.mjs`. Lihat bagian Co-op. Online lewat internet (server/matchmaking) belum ada. |
| Akun cloud (Google & email) | **Kode siap, butuh konfigurasi Firebase Anda** | Daftar/masuk dengan email atau Google, progres disimpan otomatis ke cloud dan dimuat di perangkat lain. Diuji di browser dengan server Firebase tiruan; belum diuji dengan proyek Firebase sungguhan dan di HP. Lihat "Akun cloud". |
| Catatan update | Berfungsi | Setelah update terpasang, game otomatis menampilkan **"Yang baru di update ini"** berisi perubahan yang belum pernah dilihat pemain; semua riwayat ada di tombol **Catatan update** di menu utama. Pemberitahuan update di menu juga menampilkan isi update sebelum diunduh (CI menaruh entri terbaru ke catatan rilis). Isinya di `js/changelog.js`: setiap update menambah satu entri baru di paling atas. |
| APK | Di-build otomatis | GitHub Actions membangun APK di setiap push dan menaruhnya di rilis `apk-latest`. |

Lagu "Black Out Days" (Phantogram) yang Anda kirim **tidak** dimasukkan ke game karena berhak cipta; gunakan menu Pengaturan → Musik latar untuk memutar file musik dari perangkat sendiri.

## Struktur

```
index.html            UI, menu, HUD, import map
tools/convert_m1b.mjs konversi model M1 Abrams baru (OBJ -> GLB terpisah per bagian)
tools/build_cars.mjs  12 mobil low-poly CC0 -> assets/models/cars.glb
tools/build_trees.mjs pohon low-poly Kenney (CC0) -> js/treegeo.js
tools/build_industrial.mjs gabung bangunan Kenney + gudang (GLB) -> assets/models/industrial.glb
js/modelbld.js        bangunan model yang bisa hancur (bongkahan, runtuh, puing)
tests/t11_weak.mjs    tembakan ke belakang & celah armor
tests/t12_rack.mjs    rak amunisi, P3K, sabuk MG
js/bush.js            semak kamuflase (model, pemasangan, efek penyamaran ke AI)
js/camomatch.js       kecocokan cat kamuflase dengan medan (AI & garasi)
js/changelog.js       catatan update ("Yang baru"), entri terbaru di atas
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
js/hudedit.js         editor HUD Kustom
js/gfx.js             tekstur prosedural, material medan, rumput, pohon, air, pasca-proses, culling per sel
js/cull.js            culling pandangan (frustum kamera + jangkauan bayangan) untuk semua objek
js/cullviz.js         overlay debug culling (peta render + statistik)
js/net.js             co-op: transport LAN Android / relay WebSocket, sinkronisasi host-klien
js/tracksynth.worklet.js  sintesis suara track
tools/coop-relay.mjs  relay co-op untuk browser/PC (Node.js, tanpa dependensi)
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

## Akun cloud (Google & email)

Menu **Akun → Simpan akun (cloud)**: masuk dengan **Google** atau **email + kata sandi** (Daftar / Masuk / Lupa sandi). Setelah masuk, progres (XP, statistik, upgrade, kamuflase, muatan amunisi, tata letak HUD, tombol, volume) diunggah otomatis ±4 detik setelah setiap perubahan, dan bisa dimuat di HP/browser lain. Pengaturan grafis tetap per perangkat. Saat masuk di perangkat yang sudah punya progres berbeda, game menanyakan mana yang dipakai (cloud atau perangkat ini). Sesi tetap tersimpan setelah aplikasi ditutup; **Keluar** menyimpan dulu lalu kembali ke akun tamu (progres lokal tidak dihapus).

Teknis: Firebase Authentication + Cloud Firestore lewat REST (`js/cloud.js`, tanpa SDK). Data per pemain di dokumen `users/{uid}`. Di aplikasi Android, login Google memakai pemilih akun bawaan Android (Credential Manager, `MainActivity.googleIdToken`); di browser memakai tombol Google Identity Services. Kata sandi Google tidak pernah disentuh aplikasi.

**Belum aktif sampai Anda mengisi konfigurasi Firebase** (paket gratis Spark cukup):

1. https://console.firebase.google.com → **Add project**.
2. **Authentication → Get started → Sign-in method**: aktifkan **Email/Password** dan **Google**. Di pengaturan Google, buka *Web SDK configuration* dan salin **Web client ID** (`….apps.googleusercontent.com`).
3. **Firestore Database → Create database** (mode produksi), lalu tab **Rules** isi:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{db}/documents {
       match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
     }
   }
   ```
4. **Project settings → General**: salin **Project ID** dan **Web API key** (jika API key belum muncul, klik *Add app → Web* sekali).
5. Untuk login Google di APK: **Project settings → Add app → Android**, package `com.steelfront.tank`, SHA-1 kunci APK CI: `A8:B4:55:22:B7:1D:4D:5A:F8:B3:AF:8F:97:4B:BA:8F:38:CD:FB:10` (dari `android/debug.keystore`; file `google-services.json` tidak perlu diunduh).
6. Isi `js/cloudcfg.js` (`apiKey`, `projectId`, `googleClientId`), commit, push → CI membuat APK baru.
7. Login Google di browser (opsional): tambahkan domain situs Anda di **Authentication → Settings → Authorized domains** dan di Google Cloud Console → *Credentials* → Web client → *Authorized JavaScript origins*.

Login Google Play Games (lama, `MainActivity.signIn`) tetap ada di kode tapi tidak dipakai menu Akun lagi; ia hanya aktif bila `game_services_project_id` di `res/values/games.xml` diisi.

## Multiplayer (Co-op & PvP)

Menu utama → **Multiplayer**. Host memilih di **Pengaturan room**:

- **Mode**: *Co-op vs AI* (2–10 pemain, semua satu tim melawan gelombang tank AI) atau *PvP tim* (2–20 pemain, Biru vs Merah, tanpa AI).
- **Jumlah pemain maks** (termasuk host). Pemain berikutnya ditolak dengan pesan "Room penuh".
- **Target kill tim** (PvP): tim yang lebih dulu mencapainya menang; jika waktu 10 menit habis, tim dengan skor lebih tinggi menang (atau seri). Pemain baru masuk ke tim yang lebih sedikit dan muncul di pangkalan timnya di ujung peta yang berlawanan. Tembakan ke kawan satu tim tidak berpengaruh. Tank yang hancur muncul lagi di pangkalan setelah 6 detik.

- **Android (LAN)**: semua HP di Wi-Fi yang sama, atau satu HP menyalakan hotspot dan yang lain tersambung ke hotspot itu. Satu pemain menekan **Buat room (host)**; pemain lain menekan **Cari room di jaringan** lalu **Gabung**, atau mengetik IP host (ditampilkan di layar host saat room dibuka). Port: TCP 47800, UDP 47801.
- **Browser / PC**: jalankan `node tools/coop-relay.mjs` di satu PC, buka game, isi alamat relay (mis. `192.168.1.10:47800`) dan nama room, lalu Host / Gabung. Relay menerima `&max=2..20` dari host (game mengirimnya otomatis).

Cara kerja: tiap pemain mengendalikan dan menghitung kerusakan tank-nya sendiri secara lokal, jadi kontrol terasa tanpa jeda. Host menjalankan AI musuh, gelombang, dan semua kehancuran dunia (dikirim sebagai id blok; generator dunia deterministik). Tembakan klien diteruskan ke host dan dihitung di sana; tembakan yang mengenai tank klien diteruskan ke klien itu dan dihitung terhadap armornya sendiri. Di co-op, pemain yang hancur muncul lagi setelah 10 detik. Pemain bisa bergabung di tengah permainan (dunia yang sudah hancur ikut disinkronkan). Jika host keluar, sesi berakhir.

Belum ada: multiplayer lewat internet (butuh server + matchmaking) dan pemulihan koneksi otomatis. Dengan banyak pemain, host mengirim pembaruan 10 kali/detik (bukan 20) bila ada lebih dari 8 klien; HP host yang lemah bisa menjadi batas.

## Kontrol

Sentuh (gaya War Thunder Mobile): stik kiri bawah untuk jalan, geser bagian kanan layar untuk membidik, TEMBAK besar di kanan bawah dengan MG, SIGHT, ZOOM, LASER di sekitarnya, REM dekat stik. Tengah bawah: diagram kerusakan, 4 slot peluru (ketuk = pilih peluru berikut, ketuk lagi = isi ulang dengan peluru itu), PEMADAM dan REPAIR. Kanan atas: KAMERA (orang ketiga / aim), MESIN. Semua elemen HUD bisa diatur lewat **HUD Kustom** (menu Jeda atau Pengaturan).

Keyboard: W/S gas, A/D belok, Spasi rem, mouse/panah bidik, klik kiri tembak, klik kanan/Shift sight, 1–4 amunisi, Q ganti amunisi, R isi ulang, L laser, Z zoom, C kamera (orang ketiga / aim), M senapan mesin, F mesin, G/T gigi (mode manual), X pemadam, H repair kit, Esc jeda.

Gamepad (mapping standar, bisa diubah): stik kiri jalan, stik kanan bidik, RT tembak, LT sight/zoom, RB MG, LB amunisi, A kamera, B rem, X isi ulang, Y kamera, Start jeda.

## Cara bermain efektif

Di sight penembak, laras diarahkan dari moncongnya ke titik di tengah reticle (koreksi paralaks teropong–laras). **Bullet drop**: peluru kena gravitasi & hambatan udara; komputer tembak hanya mengkompensasinya untuk jarak yang di-LASER. Tanpa laser dipakai battlesight (APFSDS 1200 m, lainnya 800 m): lebih jauh dari itu peluru jatuh di bawah tengah reticle (pakai tanda holdover 2 mil di bawah titik bidik, atau LASER), lebih dekat peluru kena sedikit di atas. Di kamera luar laras tidak dinaikkan sama sekali sampai Anda me-LASER, jadi sasaran jauh harus dibidik di atasnya. HEAT/HE lebih lambat sehingga jatuhnya lebih banyak daripada APFSDS. Saat masuk mode aim, teropong langsung melihat titik yang sama dengan reticle kamera luar. APFSDS untuk tank, HEAT untuk sisi/belakang, HE untuk bangunan dan merusak track/optik, SMOKE untuk menutup pandangan AI. Depan turret M1 tahan APFSDS musuh, jadi hadapkan bagian depan ke musuh.

## Pengujian yang sudah dilakukan

- Logika headless di Node.js (`tests/t1.js`–`t8_drivetrain.js`, memakai three@0.160.0 asli di `node_modules` folder induk): pembangkitan dunia, pemisahan model, drivetrain (0–32 km/j, kecepatan puncak, mundur, idle), belok, stabilizer, jembatan, sungai, duel penetrasi, AI, runtuhan bangunan & jembatan. `tests/smoke.js` masih memakai pengganti Three.js lama (`tests/three-stub`) yang tidak mendukung grafis baru; pemeriksaan `main.js` sekarang dilakukan di browser.
- Browser (Chromium headless, renderer perangkat lunak): render kota/desa, kehancuran bangunan dengan puing permanen, HUD Kustom (seret, ukuran, sembunyikan, simpan), suara track (AudioWorklet), pengaturan **Partikel bangunan** (Mati: 0 serpihan, Sedikit: ±1/4, Penuh), co-op dua halaman lewat relay (bergabung, sinkron posisi, tembakan, kehancuran dunia, hit diteruskan, mati & respawn, gelombang musuh, host keluar), dan PvP empat halaman (pembagian tim, pemain ke-4 ditolak saat maks 3, tembakan kawan diabaikan, tembakan lawan diteruskan, skor & feed kill, respawn di pangkalan, akhir match menang/kalah).
- Belum diuji: room besar (10–20 pemain) sungguhan, multiplayer LAN di HP Android sungguhan (kode Kotlin hanya dikompilasi di CI) dan performa di HP sungguhan.

## Update APK

- **Tidak bentrok lagi:** APK dari CI selalu ditandatangani dengan satu kunci tetap (`android/debug.keystore`, sandi standar debug Android `android`) dan `versionCode` naik tiap build (100 + nomor run CI), jadi APK baru selalu terpasang sebagai **update** di atas versi lama; progres dan pengaturan tetap. Pengecualian sekali saja: APK dari sebelum kunci tetap ini (build CI #14 ke bawah) memakai kunci acak, jadi versi lama itu harus di-uninstall satu kali.
- **Update dari dalam aplikasi:** saat dibuka, game mengecek rilis `apk-latest` di GitHub (catatan rilis berisi `versionCode=N`). Bila ada versi lebih baru, menu utama menampilkan "Versi baru tersedia" + tombol **Update sekarang**: APK diunduh (DownloadManager, dengan persentase), lalu layar pemasangan Android terbuka dan pemain cukup menekan **Perbarui**. Pertama kali Android meminta izin "Instal aplikasi tidak dikenal" untuk Steel Front. Bila unduhan di dalam aplikasi gagal, link dibuka di browser. Android tidak mengizinkan aplikasi sideload memasang update diam-diam tanpa konfirmasi pengguna.
- Kunci ini hanya untuk build uji/sideload; rilis Play Store memakai `keystore.properties` sendiri, dan izin `REQUEST_INSTALL_PACKAGES` sebaiknya dihapus untuk versi Play Store (update lewat Play Store).

## Bekas tembakan & texture

- Bekas tembakan (decal) diproyeksikan ke permukaan mesh tank yang benar-benar kena (raycast ke model lalu `DecalGeometry`), jadi mengikuti bentuk tank, bukan cakram hitam melayang. Jenis: tembus (foto lubang peluru + bara yang meredup), tidak tembus (goresan/penyok), HE (jelaga hangus lebar). Maks 60 per tank.
- Roda jalan duduk tepat di atas track (radius & posisi dari ukuran model sebenarnya); bagian stray mesh tidak lagi ikut berputar bersama sprocket/idler.
- Texture foto nyata (CC0, `assets/tex/`, ±580 KB, 512 px) menggantikan texture prosedural setelah dimuat (warna rata-ratanya disamakan agar keseimbangan warna peta tetap); texture prosedural tetap jadi cadangan.

## Kredit texture (CC0)

- ambientCG (CC0, https://ambientcg.com): Ground037 (rumput), Ground054 (tanah/pasir), Asphalt031 (aspal), Rock030 (batu), Concrete034 (beton), Bricks105 (bata), Plaster001 (plester), RoofingTiles006 (genteng), CorrugatedSteel002 (seng), Planks037A (kayu).
- Kerusakan (`sfx/dmg_*.ogg`): craigsmith "G17-14-Several Big Metal Hits", Freesound #438160; xkeril "Big falling debris (crash)", Freesound #703248 — CC0.
- Suara kru (`assets/audio/voice/`): alean, Freesound #520410, #520408, #520405, #520391, #520392, #520403, #520407, #520383, #520376, #520363, #520422, #520386, #520401; Blankened, Freesound #844400, #844416 — semua CC0.
- Motor turret (`turret_motor.ogg`, `turret_stop.ogg`): "Rotating tank turret planetary electric motor" oleh lorefold, Freesound #607310, CC0.
- Semak kamuflase (`assets/tex/bush.webp`): atlas disusun dari ambientCG LeafSet019 (ranting cemara), LeafSet005 dan LeafSet013 (daun), CC0.
- Pohon (`js/treegeo.js`): Kenney Nature Kit 2.1, CC0 — https://opengameart.org/content/nature-kit (tree_pineDefaultA, tree_oak).
- Mobil (`assets/models/cars.glb`): 12 mobil jalanan dari "Rally Cars Low Poly 3D Models" karya Kayque Rotondo, CC0 1.0 — https://github.com/kayquer/rally-cars-low-poly-3d-models (street_hatchback_bombom, _cocada, _pirulito, _brigadeiro, _jujuba, _fosforo, _rastilho, _lampejo, _polvora, street_coupe_dengo, street_wagon_rapadura, street_minivan_pudim).
- Bangunan (`assets/models/industrial.glb`): Kenney *City Kit Industrial* (CC0) — https://opengameart.org/content/city-kit-industrial ; *Warehouse building, low poly* (CC0) — https://opengameart.org/content/warehouse-building-low-poly . Warna diubah ke beton/karat netral.
- *Bullet decal* — musdasch, OpenGameArt (CC0): https://opengameart.org/content/bullet-decal

## Kredit musik (BGM)

- `bgm_menu.ogg` — *Military March* oleh **Bogart VGM**, lisensi CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/) — https://opengameart.org/content/military-march
- `bgm_battle.ogg` — *The Enemy Marches* oleh **Peter Eastman**, lisensi CC-BY 3.0 (https://creativecommons.org/licenses/by/3.0/) — https://opengameart.org/content/the-enemy-marches
- `bgm_menu2.ogg` — *Laments of the War* oleh **Cethiel**, CC0 — https://opengameart.org/content/laments-of-the-war
- `bgm_battle2.ogg` — *War Theme* oleh **Spring Spring**, CC0 — https://opengameart.org/content/war-theme
- `bgm_battle3.ogg` — *Wasteland Showdown* oleh **Matthew Pablo** (http://www.matthewpablo.com), lisensi CC-BY 3.0 — https://opengameart.org/content/wasteland-showdown-battle-music
- `bgm_battle4.ogg` — *The Tread of War*, composed by **Jonathan Shaw** (www.jshaw.co.uk), lisensi CC-BY 3.0 — https://opengameart.org/content/the-tread-of-war-rpg-orchestral-essentials-military-music

Keduanya dikonversi/dikompres ke OGG.

## Kredit suara mesin & track (CC-BY 3.0)

Rekaman tank Leopard 2A4 oleh **JoniHeinonen** (Freesound, paket *Heavy trucks, tanks and other warfare*, Tampere, Finlandia 2011), lisensi Creative Commons Attribution 3.0 (https://creativecommons.org/licenses/by/3.0/). Dipotong, dijadikan loop, mono, dinormalisasi:
- `engine_idle.ogg` — *WAR-TANK, LEOPARD-ENGINE STAND BY-Leopard 2A4 48000 cc diesel engine close by-0001* — https://freesound.org/s/161888/
- `engine_run.ogg` — *WAR-TANK-ENGINE RUNNING-Leopard 2A4 engine running-0001* — https://freesound.org/s/161895/
- `track_rattle.ogg` — *WAR-TANK-ENGINE AND CRAWLERS-Crawlers rattling and engine sounds-0004* — https://freesound.org/s/161894/

## Kredit suara (CC0 / domain publik)

- `mg_shot.ogg` — *Machine Gun Single Shot* (M240) oleh qubodup, CC0 — https://freesound.org/s/854347/ (ditambah gema pendek dan dinormalisasi)

Semua SFX di `assets/audio/sfx/` berasal dari paket CC0 di OpenGameArt (atribusi tidak wajib, dicantumkan sebagai terima kasih), dipotong, dijadikan mono dan dinormalisasi:

- *100 CC0 metal and wood SFX* — rubberduck: https://opengameart.org/content/100-cc0-metal-and-wood-sfx
- *27 Metal Audio Samples* — blacklodgegames: https://opengameart.org/content/27-metal-audio-samples-sfx
- *Metal Impact Sounds* — BMacZero: https://opengameart.org/content/metal-impact-sounds
- *75 CC0 breaking/falling/hit SFX* — rubberduck: https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx
- *40 CC0 water/splash/slime SFX* — rubberduck: https://opengameart.org/content/40-cc0-water-splash-slime-sfx
- *150 game effect sounds* (kompilasi CC0: Kenney Impact Sounds & Sci-fi Sounds): https://opengameart.org/node/195932

