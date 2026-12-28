// "Yang baru" — update notes shown in the game. Add a NEW ENTRY AT THE TOP with every update (id = previous id + 1).
// Put its English and Russian texts in changelog-i18n.js.
// After an update, the game shows every entry the player has not seen yet; the CI build also puts the newest entry
// into the release notes, so the in-app update prompt can list it before downloading.
export const CHANGES = [
  { id: 173, title: "Laras tidak tembus bangunan dan tombol berlogo", items: [
    "Laras meriam tidak lagi menembus bangunan: turret berhenti di dinding, atau berputar lewat sisi lain bila jalannya kosong. Berlaku untuk pemain dan AI.",
    "Bila tank maju dengan laras menghadap dinding, tank berhenti saat ujung laras menyentuhnya. Bila larasnya menyerempet sudut bangunan, turret terdorong ke samping.",
    "Mode artileri: bila putaran meriam sudah mentok, kendaraan berbelok sendiri ke arah sasaran lalu menurunkan kaki penahannya lagi. Truk roket maju mundur pendek untuk berputar.",
    "Tombol di layar kini memakai logo: tembak, bidik, zoom, kamera, mesin, komandan, asap, MG, pemadam, dan lainnya. Logo mesin berwarna oranye saat mesin mati.",
  ] },
  { id: 172, title: "Autoloader 183 mm dan bangunan baru", items: [
    "Autoloader penghancur tank 183 mm kini benar-benar mengambil selongsong bubuk dari rak di sebelah kiri: cakar tiga jari turun ke tabung, menjepit pangkal selongsong, dan menariknya keluar.",
    "Lengannya lalu mengangkat selongsong, menyeberang ke belakang laras, dan meletakkannya di baki. Setelah cakar lepas dan naik, pendorong memasukkannya ke laras.",
    "Kota mati bertambah luas: kota tua gurun di barat, pangkalan militer di timur, dan kompleks gudang di selatan pangkalan, dengan 200 bangunan tambahan.",
    "Bangunan baru: rumah beratap datar, toko sudut, bengkel beratap seng tambalan, rumah-rumah runtuh, gudang berpagar, blok beton tiga lantai, markas dengan menara radio, hanggar pesawat, menara jaga, dan bunker.",
  ] },
  { id: 171, title: "Peta baru: Kota mati", items: [
    "Peta baru Kota mati: kota panel yang ditinggalkan, dengan lebih dari 200 bangunan di sepanjang sungai berkelok, halaman dalam, pabrik dengan tangki minyak berkarat, dan halaman derek.",
    "Sungainya bisa diseberangi di empat tempat: jembatan rangka besar, dua jembatan beton kecil, dan air dangkal di samping jembatan pejalan kaki yang runtuh.",
    "Pilih peta di layar Pilih mode. Untuk permainan online, host memilih peta di pengaturan room; pemain lain memuat peta itu sendiri lalu bergabung lagi.",
    "Mengganti peta memuat ulang game sebentar. Latihan dan Kampanye selalu memakai peta Lembah sungai.",
    "Di kota, AI kini mencari jalan lewat jalanan dan jembatan, melambat di tikungan, dan meluruskan badan sebelum naik jembatan kecil.",
  ] },
  { id: 170, title: "Granat asap dan detail tank", items: [
    "Pelontar granat asap kini bisa dipakai: tombol ASAP (keyboard: J) melempar enam granat ke arah depan turret dan menutup tank selama sekitar 24 detik. Ada dua salvo, jeda 8 detik, dan terisi lagi saat berhenti di markas.",
    "Tersedia di M1 Abrams, T-72B3, Leopard 2A4, dan tank lain yang punya pelontar. Di Bengkel, pelontar bisa dipasang di tank mana pun yang punya turret.",
    "AI sulit membidik tank di balik asap: ia hanya menebak dari posisi terakhir yang terlihat, tebakannya makin meleset, dan setelah asap hilang ia harus membidik ulang.",
    "Tank AI yang punya pelontar juga bisa menutup diri dengan asap lalu mundur setelah terkena tembakan.",
    "T-72B3 lebih mirip blueprint: rok samping dengan tepi bergelombang, hidung fender lancip, kotak samping turret miring bernomor 110, perisai komandan berjendela, dan dek mesin baru.",
    "T-62 lebih mirip blueprint: kubah turret yang naik dari depan, nomor 953, tangki BBM bersilang di fender kanan, kotak dan rantai cadangan di kiri, serta kisi mesin baru.",
    "Leopard 2A4 lebih mirip blueprint: pipi turret menyerong, bustle yang menyempit, empat pelindung samping tebal di depan, alat dan pintu kotak di sisi lambung, serta kisi kipas yang lebih rapat.",
    "Di Bengkel, kelas tank rakitan mengikuti lambung yang dipakai. Mengganti turret atau meriam tidak mengubah kelas; kelasnya tertulis di bawah daftar model dasar.",
  ] },
  { id: 169, title: "Kelas AI dipisah", items: [
    "Tank AI, musuh maupun kawan, kini sekelas dengan tank Anda: tank lama melawan tank lama, tank modern melawan tank modern. Berlaku di pertempuran, misi, bertahan, co-op dan 10 vs 10.",
    "Bila Anda berganti kelas di tengah pertempuran, tank AI yang datang berikutnya mengikuti kelas baru. Di permainan online kelas mengikuti tank host.",
  ] },
  { id: 168, title: 'T-72B3, T-62, dan Leopard 2A4', items: [
    'Tiga tank baru dengan bentuk mengikuti blueprint: T-72B3 (2016), T-62, dan Leopard 2A4. Bisa dipilih di garasi, diubah di Bengkel, dan muncul sebagai musuh.',
    'T-72B3: pelindung reaktif berbentuk baji di turret, panel di sisi lambung, jeruji baja di belakang, meriam 125 mm dengan autoloader. Masuk kelas Tank modern.',
    'Leopard 2A4: turret kotak dengan bustle panjang, meriam 120 mm, mesin 1.500 PS. Masuk kelas Tank modern.',
    'T-62: turret cor bulat, meriam baru 115 mm U-5TS, roda bintang lima, dan dua drum di belakang. Masuk kelas Tank lama.',
    'Tanda putar abu-abu besar tidak lagi muncul sebelum video pembuka.',
    'Suara komandan (dan kru lain) langsung berhenti saat ia gugur, juga di tengah kalimat. Sebelumnya kalimat terakhir dan yang sudah antre masih terdengar.',
    "Bila ada kru gugur, kru lain mengambil alih posnya setelah 5 detik, juga pos komandan dan pengisi. Kerjanya lebih lambat: turret 55%, mengemudi 60%, isi ulang 1,9x lebih lama.",
    "Kru pengganti datang setelah 45 detik, satu per satu (hitung mundur KRU di panel kecepatan), lalu kinerjanya normal lagi. P3K tetap cara tercepat.",
    "Setelah posnya diambil alih, aba-aba komandan terdengar lagi dengan suara lain dan sedikit lebih lambat.",
  ] },
  { id: 167, title: 'Tank modern dan tank lama dipisah', items: [
    'Daftar kendaraan kini dibagi dua kelas: Tank modern dan Tank lama (Perang Dunia II sampai tahun 1960-an). Berlaku di garasi, di model dasar Bengkel, dan saat berganti kendaraan di pertempuran.',
  ] },
  { id: 166, title: 'Object 279 dan empat rantai', items: [
    'Tank baru: Object 279 dengan lambung pipih berbentuk perisai, turret cor bulat, meriam 130 mm, dan empat rantai. Bisa dipilih di garasi, diubah di Bengkel, dan muncul sebagai musuh.',
    'Empat rantai kini jadi pilihan di Bengkel (tab roda) untuk kendaraan berantai lain: tekanan tanah kira-kira setengahnya, tetapi kendaraan lebih berat.',
    'Bidikan punya tiga jarak: 3x, 8x, dan 16x. Tekan ZOOM untuk berpindah. Optik yang ditingkatkan menambah jarak terjauh, optik yang rusak hanya 3x.',
    'Hidrolik pengangkat meriam di dudukan terbuka kini benar-benar tersambung: silinder berputar dan batangnya memanjang mengikuti naik turunnya laras.',
    'Komandan yang gugur kini terkulai di dalam lubang palka. Tangannya tidak lagi menembus bodi tank.',
  ] },
  { id: 165, title: 'Komandan di palka, KV-2, dan T-34/76', items: [
    'Komandan bisa masuk ke turret dan menutup palka, atau membukanya dan berdiri lagi, lengkap dengan animasinya. Pakai tombol KOMANDAN atau tombol K.',
    'Selama komandan di luar, musuh terlihat di peta dari jarak lebih jauh: semua yang ada dalam lingkaran di minimap, dan yang terlihat langsung sampai 3 km. Saat ia di dalam, pantauan kembali seperti biasa, tetapi ia terlindung.',
    'Palka komandan kini benar-benar berlubang: dinding, kursi, dan lantai di dalamnya terlihat.',
    'Perbaikan: video pembuka terlihat dari awal di layar pemuatan. Sebelumnya di HP hanya gambar terakhirnya yang muncul.',
    'Tank baru: KV-2 dengan howitzer 152 mm (menggantikan MBT modern) dan T-34/76 dengan turret segi enam. Keduanya bisa dipilih di garasi, diubah di Bengkel, dan muncul sebagai musuh.',
  ] },
  { id: 164, title: 'Armor slat dan ERA yang lebih nyata', items: [
    'Armor slat di Bengkel kini berupa sangkar sungguhan: panel berbingkai dengan batang rata, tiang penguat, dan penyangga yang dilas ke turret dan belakang lambung. Sangkar menutup sisi dan belakang, bagian depan terbuka untuk meriam.',
    'Bata ERA tersusun rapi per pelat, dengan tutup dan bautnya. Pelontar granat asap menempel di dinding turret, juga pada turret bulat.',
  ] },
  { id: 163, title: 'M1 Abrams di Bengkel, rok samping berpanel, dan logo timbul', items: [
    'M1 Abrams kini bisa diedit di Bengkel: panjang, lebar, tinggi, turret, roda, mesin, meriam, armor, dan ekstra. Bentuk aslinya ikut menyesuaikan, dan Reset mengembalikannya seperti semula.',
    'Rok samping tank di Bengkel kini berupa panel terpisah dengan engsel, baut, gagang, dan karet di tepi bawahnya, tidak lagi satu pelat polos.',
    'Perbaikan: mode edit HUD tidak lagi tertinggal di atas menu utama. Perubahan HUD tetap tersimpan.',
    'Logo K17 di kendaraan kini berbentuk timbul 3D, lebih kecil, dan menyatu dengan cat serta kamuflasenya.',
  ] },
  { id: 162, title: 'Isi ulang manual yang nyata, crane Karl, dan logo', items: [
    'Pengisi Koksan, Malka, M107, dan Bufla kini berjalan ke kotak amunisi, mengambil peluru yang ada di sana dengan kedua tangan, lalu membawanya ke meriam. Peluru di kotak berkurang satu per satu dan diisi lagi setelah kosong.',
    'Karl-Gerät punya crane yang mengangkat peluru dan isian ke rel, lalu mendorongnya ke laras. Krunya bertambah dua orang: satu pengisi lagi dan satu operator crane. Bila salah satunya tewas, isi ulang lebih lambat.',
    'Meriam Karl-Gerät tidak lagi berbelok sendiri: kendaraannya yang berputar ke arah sasaran. Tulisan di sisinya kini K17.',
    'Gunner di kendaraan terbuka memegang dua setir yang benar-benar berputar mengikuti arah dan ketinggian meriam.',
    'Logo K17 Project Studio kini ada di setiap kendaraan.',
    'Intro dan layar loading memakai animasi logo K17 Project Studio yang baru.',
    'Kamera kill dikecilkan dan dipindah ke pojok supaya tidak menutupi layar.',
  ] },
  { id: 161, title: 'Karl, Bufla, dan Strv 103 lebih mirip aslinya', items: [
    'Strv 103 dibentuk ulang dari gambar aslinya: badan rendah berbentuk baji, laras keluar langsung dari pelat depan, pagar baja, bilah dozer, dan kisi mesin di samping meriam.',
    'Roda Strv 103 kini memakai lengan ayun dan silinder hidrolik yang terlihat memanjang dan memendek. Meriamnya paten di badan: arah serta naik-turunnya ikut badan tank.',
    'Karl-Gerät dan Bufla dibentuk ulang dari gambarnya: rumah laras, sungsang, jalan samping berpagar, dan lengan roda pada Karl; kap mesin, perisai, serta roda pada Bufla.',
    'Rantai tidak lagi menembus roda saat badan Strv 103 mendongak atau menunduk. Di semua tank, rantai kini melingkari roda paling depan dan paling belakang dengan benar.',
  ] },
  { id: 160, title: 'Karl-Gerät, Bufla, dan Strv 103', items: [
    'Karl-Gerät 040 "Eva": mortir raksasa 600 mm di atas rantai, 123 ton. Peluru 2,2 ton dengan ledakan terbesar di game, tetapi sangat lambat dan isi ulangnya 32 detik. Dibidik dari kamera artileri.',
    'Bufla: meriam 88 mm Flak 18 di half-track Sd.Kfz. 8 berlapis baja, dengan perisai besar, roda berselang-seling, dan peti amunisi anyaman. Kru meriamnya terbuka.',
    'Strv 103 (S-Tank): tank Swedia tanpa turret. Meriam 105 mm terpasang tetap, jadi seluruh badan tank yang berputar dan menunduk atau mendongak untuk membidik. Saat berhenti, tank berputar sendiri ke arah bidikan.',
  ] },
  { id: 159, title: 'Kru terlihat, bergerak, dan kill cam', items: [
    'Model kru baru berseragam lapangan dan berhelm baja: pengemudi, penembak, komandan, dan pengisi. Komandan berdiri di palka terbuka; kru half-track dan meriam terbuka terlihat semua. Kru di dalam tank terlihat di x-ray garasi dan kamera tembakan.',
    'Kru bergerak: pengisi mengambil dan mendorong peluru saat isi ulang, penembak memutar roda bidik, kru tersentak saat meriam menembak, dan komandan memakai teropong.',
    'Kepala kru menoleh ke musuh terdekat yang terlihat di peta.',
    'Kru yang terkena senapan mesin atau meriam langsung tewas. Komandan di palka dan kru terbuka bisa ditembak dari luar; di bengkel palka komandan bisa ditutup.',
    'Kill cam: saat kru tewas atau tank hancur, jendela besar memutar ulang peluru dan pecahannya secara lambat, juga saat tank Anda sendiri yang hancur.',
  ] },
  { id: 158, title: 'Tujuh kendaraan baru', items: [
    'Meriam gerak sendiri baru: M-1978 Koksan 170 mm, 2S7M Malka 203 mm, M107 175 mm, dan Type 99 155 mm. Pilih di garasi; cara menembaknya sama dengan truk artileri. Tiga yang pertama menurunkan sekop belakang saat menembak dan arah sampingnya terbatas ±30°.',
    'Half-track Amerika M2, M3, dan M3A1 dengan bodi sendiri dan senapan mesin .50. Tahan TEMBAK untuk menembak beruntun: menembus half-track dan truk, tetapi tidak menembus tank.',
    'Kabin 2S7M Malka kini detail: papan pemecah air, rak mata rantai cadangan, kabel dan cincin derek, pegangan, tangga, wiper, dan spion.',
    'Model ban baru di bengkel (kendaraan roda dan half-track): 8 pola tapak, 6 bentuk dinding samping, dan 6 model velg yang bisa dicampur bebas. Hanya mengubah tampilan.',
    'Roda jalan terluar tidak lagi menempel pada roda gigi dan roda belakang rantai. Roda tank berat PD II dan penghancur tank kini tersusun selang-seling, tidak saling menembus.',
    'Berat fender rantai dihitung lagi; sejak versi sebelumnya tidak ikut dihitung.',
  ] },
  { id: 157, title: 'Sepatbor half-track menyambung mulus', items: [
    'Truk half-track bermoncong: sepatbor depan, pijakan pintu, dan fender rantai kini satu lembar pelat yang melengkung mulus mengikuti ban. Lipatan aneh di belakang roda depan hilang.',
    'Half-track bermoncong bawaan kini memakai roda depan besar yang mengisi sepatbornya dan fender yang lebih lebar.',
  ] },
  { id: 156, title: 'Roda depan, fender, dan bumper half-track bisa diatur', items: [
    'Bengkel, tab Gerak: roda depan half-track punya slider sendiri untuk diameter, lebar ban, geser maju/mundur, dan geser ke luar.',
    'Fender rantai kini bisa disesuaikan: model, panjang ke depan dan belakang, bentuk ujung (rata, miring, melengkung), lebar, tinggi tepi samping, ketinggian, tebal, dan kotak alat. Bentuknya kini pelat pres yang menyambung dari sepatbor depan ke belakang. Fender tidak lagi menembus roda depan.',
    'Truk bermoncong: model, lebar, tinggi, dan letak bumper bisa diatur; sepatbor depan dan pijakan pintu bisa dilepas.',
    'MBT modern dan MBT rendah: palka dan kaca periskop pengemudi yang tertutup turret kini berada di pelat depan dan terlihat.',
  ] },
  { id: 155, title: 'Rantai putus jatuh dengan nyata', items: [
    'Rantai yang putus kini bergerak per mata rantai: lepas dari roda, terbawa putaran roda, tergilas, lalu tertinggal memanjang di tanah saat tank terus menggelinding.',
    'Bila tank diam, rantai terbuka di roda ujung dan terjuntai. Menekan gas memutar roda penggerak dan menarik rantai itu lepas.',
    'Rantai yang jatuh rebah di tanah mengikuti permukaan, dengan bunyi besi beradu. Setelah diperbaiki, rantai lama hilang dari tanah.',
  ] },
  { id: 154, title: 'Bayangan rumput tidak berkedip, game lebih ringan', items: [
    'Bayangan pada rumput tidak lagi berkedip. Rumput di tempat teduh kini hijau gelap, bukan hitam pekat, dan bayangan tidak lagi bergetar saat tank berjalan.',
    'Benda yang tertutup penuh oleh bangunan tidak lagi digambar dan langsung kembali saat terlihat. Di kamera artileri semua yang ada di layar tetap terlihat.',
    'Benda di belakang kamera tidak digambar. Bila bayangannya masih terlihat, hanya bayangan itu yang dibuat, dengan model paling sederhana.',
    'Tank dan mobil yang jauh digambar tanpa detail yang lebih kecil dari satu piksel. Resolusi dan jarak pandang tetap.',
  ] },
  { id: 153, title: 'Lebih lancar, patah-patah berkurang', items: [
    'Tembakan, ledakan, pohon tumbang, dan tank yang baru terlihat tidak lagi membuat game tersendat: semuanya disiapkan saat pertempuran dimuat.',
    'Mode dengan gelombang musuh dan 10 lawan 10 menampilkan layar persiapan kendaraan saat pertama kali dimainkan. Setelah itu musuh baru muncul tanpa jeda.',
    'Beban prosesor lebih rendah. Kualitas grafik, resolusi dan jarak pandang tetap.',
  ] },
  { id: 152, title: 'Game lebih ringan untuk HP low end', items: [
    'Beban prosesor dan jumlah gambar per frame turun jauh, paling terasa di 10 lawan 10. Kualitas grafik, resolusi dan jarak pandang tidak dikurangi.',
    'Roda dan rantai tank berputar sesuai kecepatan aslinya. Sebelumnya bisa berputar dua kali terlalu cepat pada FPS rendah.',
    'Truk dan jip di pangkalan dipindah dari jalan, sehingga jalan bebas dilewati.',
  ] },
  { id: 151, title: 'Rak peluru ikut berkurang', items: [
    'Tank 183 mm sekarang mengisi dalam dua tahap seperti aslinya: proyektil dari drum, lalu selongsong pendorong dari rak 9 tabung. Tiap pengisian mengosongkan satu tempat di drum dan satu tabung di rak.',
    'Drum peluru sekarang maju tepat satu tempat untuk setiap peluru, berurutan, dan tidak lagi berputar terlalu jauh.',
    'Pengisian howitzer diperbaiki: peluru dan bubuk mesiu masuk sepenuhnya ke laras dan tidak lagi ikut keluar bersama baki.',
  ] },
  { id: 150, title: 'Palka pengemudi tidak terhalang lagi', items: [
    'Pada tank 183 mm, palka pengemudi digeser ke samping. Sekarang bebas dari kaki penyangga laras dan dudukan meriam.',
  ] },
  { id: 149, title: 'Penyangga laras dan drum yang berkurang', items: [
    'Tank 183 mm punya penyangga laras di depan. Penyangga terbuka dan terlipat sendiri saat laras digerakkan atau menembak, lalu naik lagi setelah tank berjalan 5 detik dengan laras lurus ke depan.',
    'Drum peluru berputar jelas pada setiap pengisian, dan satu tempatnya menjadi kosong. Setelah 8 peluru habis, drum berputar sekali lagi dan diisi ulang satu per satu dari persediaan tank.',
  ] },
  { id: 148, title: 'Meriam 183 mm dan animasi isi ulang', items: [
    'Penghancur tank baru dengan meriam raksasa 183 mm (terinspirasi FV4005), ada di Bengkel. Pelurunya diambil dari drum berputar: drum berputar satu langkah, peluru dipindah ke belakang meriam, didorong masuk, lalu blok menutup.',
    'Pengisian howitzer sekarang terlihat: laras turun, blok terbuka, selongsong keluar, lalu peluru dan isian pendorong didorong masuk.',
    'Semua turret punya lubang pembuangan selongsong. Tempat dan ukurannya menyesuaikan meriam secara otomatis, dan selongsong terlempar keluar setelah menembak.',
    'Tombol baru di editor semak: Jaring laras. Jaring kamuflase melilit laras dan ikut bergerak bersamanya. Semak lama yang menempel di laras otomatis menjadi jaring.',
    'Terjemahan Inggris dan Rusia dilengkapi: menu jeda, bengkel, misi, dan HUD.',
  ] },
  { id: 147, title: 'Menu jeda baru', items: [
    'Menu jeda lebih sederhana: satu tombol Lanjut dan enam tombol berikon. Semuanya terlihat sekaligus di HP, termasuk tombol Menu utama yang dulu terpotong layar.',
  ] },
  { id: 146, title: 'Suara tembakan lebih kuat dan serempak', items: [
    'Howitzer 155 mm punya dentuman sendiri yang lebih berat, keras, dan panjang.',
    'Teriakan "Fire" kini keluar bersamaan dengan tembakan dan tidak lagi menutupi suara meriam.',
  ] },
  { id: 145, title: 'Konvoi di lapangan tembak, howitzer lebih kuat', items: [
    'Lapangan tembak: target bisa berupa konvoi 2 sampai 6 kendaraan. Atur formasinya (satu baris, dua baris, zigzag, baji, berjajar), spasinya, dan pilih jalan atau diam.',
    'Tank yang hancur langsung hilang bersama api, asap, dan puingnya begitu tank baru muncul.',
    'Ledakan howitzer 155 mm lebih kuat dan lebih luas: kru dan mesin di dekatnya lebih mudah kena, dan rantai bisa putus dari jarak sekitar 13 m.',
  ] },
  { id: 144, title: 'Model tank baru', items: [
    'Tank utama kini memakai model buatan sendiri: roda ganda sewarna badan, panel samping berengsel, teropong komandan, pelontar asap, kisi mesin, dan lampu.',
    'Armor depan dan pipi turret mengikuti kemiringan pelat yang terlihat, jadi titik tembus sesuai dengan bentuk tank.',
    'Suara tembakan meriam baru dari rekaman tank asli, serta logo dan ikon baru.',
  ] },
  { id: 143, title: 'Hapus akun dan tentang game', items: [
    'Layar Akun: akun cloud kini bisa dihapus beserta datanya, dan ada kartu Tentang game berisi kredit musik dan kebijakan privasi.',
  ] },
  { id: 142, title: 'Menu utama baru', items: [
    'Menu utama kini lebih sederhana: tombol berada dalam satu baris di bawah, sehingga kendaraan Anda terlihat jelas.',
  ] },
  { id: 141, title: 'Intro menjadi layar loading', items: [
    'Video intro kini diputar sebagai layar loading, dengan ikon bulat yang berputar dan persentase di kanan bawah selama data game dimuat. Setelah siap, ikon berubah menjadi tombol Lewati.',
  ] },
  { id: 140, title: 'Video pembuka dan rongga roda', items: [
    'Game kini dibuka dengan video K17 Project Studio sambil memuat. Ketuk layar untuk melewati; bisa dimatikan di Pengaturan.',
    'Roda yang belok penuh tidak lagi masuk ke lambung: lambung kini punya rongga roda sedalam jangkauan bannya, lengkap dengan poros penggeraknya.',
  ] },
  { id: 139, title: 'Kemudi roda yang bisa diatur per gandar', items: [
    'Mode build, tab Gerak: setiap gandar roda bisa dibuat lurus, belok, atau belok terbalik, dan besar sudut beloknya bisa diatur. Berlaku untuk kendaraan roda, truk, dan roda depan half-track.',
    'Pilihan cepat: depan saja, depan + belakang terbalik, belakang saja, semua roda dengan radius kecil, dan semua searah (bergerak menyamping seperti kepiting).',
    'Knalpot kini dipasang di sisi lambung, bukan lagi di atas dek, saat mesin berada di depan atau di tengah, sehingga tidak menghalangi turret dan meriam.',
    'Kotak peralatan di dek tidak lagi menembus turret: letaknya otomatis di luar jalur putar turret, atau di sisi lambung bila dek tidak cukup.',
  ] },
  { id: 138, title: 'Roket Katyusha untuk semua tank di mode build', items: [
    'Mode build, tab Meriam: roket Katyusha (M-8, M-13, M-13UK, M-20, M-31) kini bisa dipasang di tank rancangan Anda, di atas turret atau langsung di atas hull, dan lebar peluncur (makin lebar makin banyak roket) serta jumlah tingkatnya (1–10) bisa diatur sendiri (juga untuk truk Katyusha).',
    'Meriam bisa dihilangkan sehingga turret hanya membawa roket, dan turretnya juga bisa dihilangkan sehingga roket berdiri di hull.',
    'Tombol baru ROKET (keyboard: N) meluncurkan salvo ke titik bidik; tekan lagi untuk berhenti.',
    'Kalau peluncur roket dipasang di hull di belakang turret, putaran turret otomatis dibatasi supaya laras dan turret tidak menembus peluncur.',
    'Peluncur di atas turret kini otomatis dihubungkan ke meriam dengan batang penyangga, seperti T34 Calliope: roket naik dan turun bersama meriam.',
    'Dudukan peluncur di turret bisa dipilih: di tengah atap seperti Katyusha, atau dua tiang di sisi kiri dan kanan turret seperti T34 Calliope.',
    'Berat roket kini memperlambat kendaraan, dan di PvP serta 10 vs 10 peluncur paling banyak 5 tingkat.',
    'Isi ulang amunisi di base dibatasi 3 kali per kendaraan dalam satu ronde.',
    'Ganti kendaraan kapan saja walau belum hancur (menu Jeda atau tombol E): kendaraan baru mulai dari base, kendaraan lama menyimpan kerusakan dan amunisinya.',
    'Asap roket kini berupa jejak utuh yang menempel di ekor setiap roket, mengikuti lintasannya, dan lebarnya sesuai ukuran roket.',
  ] },
  { id: 137, title: 'Slogan di layar loading ikut diterjemahkan', items: [
    'Slogan di logo layar loading kini mengikuti bahasa yang dipilih: Indonesia, Inggris, atau Rusia, sejak layar pertama muncul.',
  ] },
  { id: 136, title: 'Kendaraan Anda di layar menu', items: [
    'Layar menu kini menampilkan kendaraan yang sedang Anda pakai (tank, truk artileri, Katyusha, atau rancangan bengkel), lengkap dengan cat dan semaknya, dan langsung berganti setelah keluar dari garasi.',
  ] },
  { id: 135, title: 'Keluarga Katyusha: peluncur dan roket baru', items: [
    'Dua truk baru: Katyusha BM-8-48 (48 roket kecil 82 mm, salvo sangat cepat) dan BM-31-12 (12 roket besar 300 mm, daya ledak terkuat).',
    'BM-13 kini punya tiga jenis roket: M-13 biasa, M-13UK yang jauh lebih akurat, dan M-20 yang lebih berat (8 roket). Pilih di garasi, bagian Jenis roket.',
    'Setiap roket punya model, suara, asap, sebaran, jangkauan, dan waktu isi ulang sendiri.',
  ] },
  { id: 134, title: 'Bidikan jarak dekat untuk truk artileri, kamera drone lebih ringan', items: [
    'Kamera drone analog tidak lagi tersendat: efek gambarnya kini jauh lebih ringan, dan garis robek serta bintik kasar yang terlihat seperti lag dihapus.',
    'Suara kru langsung berhenti saat garasi atau mode build dibuka, juga di tengah pertempuran, dan kembali setelah Anda keluar.',
    'Katyusha dan truk 155 mm kini punya bidikan jarak dekat seperti tank: tombol BIDIK DEKAT. Tembakan dibuat sedatar mungkin, dan target yang tertutup kabin dicapai dengan muatan lebih kecil.',
    'Peluncur Katyusha kini berputar 110° ke kiri dan kanan (sebelumnya 35°), dan kedua truk memutar senjatanya lebih cepat.',
    'Rekoil mengikuti arah tembakan: menembak ke depan mengangkat hidung truk, menembak ke samping memiringkannya. Katyusha hanya bergoyang ringan, meriam 155 mm jauh lebih terasa.',
  ] },
  { id: 133, title: 'Meriam 155 mm juga tetap mengarah ke target', items: [
    'Truk artileri 155 mm kini juga tetap membidik target terakhir saat Anda kembali ke kamera biasa, dan bisa menembak dari sana. Tekan BEBAS untuk melepasnya.',
    'Kaki penahannya naik sendiri saat Anda menyetir, lalu turun lagi setelah truk berhenti.',
  ] },
  { id: 132, title: 'Peluncur Katyusha tetap mengarah ke target', items: [
    'Saat kembali dari bidikan artileri ke kamera biasa, peluncur Katyusha tetap terangkat dan mengarah ke target terakhir, dan salvo bisa ditembakkan dari sana. Tekan BEBAS untuk melepasnya dan membidik dengan kamera lagi.',
  ] },
  { id: 131, title: 'Perbaikan suara "Fire!" saat menembak', items: [
    'Kru kini meneriakkan "Fire!" di setiap tembakan. Sebelumnya teriakan itu sering hilang karena kalah oleh arahan bidik komandan.',
    'Dentuman meriam kini berbunyi tepat saat menembak (sebelumnya terlambat 0,4 detik) dan tidak lagi mengecil karena suara kru.',
  ] },
  { id: 130, title: 'Kamera bebas, suara kru tegas, dan roket Katyusha lebih mematikan', items: [
    'Damage dan jangkauan ledakan roket Katyusha dinaikkan: satu salvo yang jatuh di kelompok tank kini menghancurkan lebih dari dua kali lebih banyak tank, dan lebih merusak bangunan.',
    'Semua suara kru direkam ulang dengan nada komando: perintah pendek, suara lebih lantang, dan nada turun di akhir kalimat. Saat keadaan tenang pun kru tidak lagi terdengar datar.',
    'Tombol BEBAS (keyboard: B): kamera bisa diputar mengelilingi kendaraan tanpa turret ikut berputar. Tekan lagi untuk kembali ke arah meriam.',
    'Kendaraan beroda kini berbelok seperti mobil asli saat mundur: setir ke kanan membawa bagian belakang ke kanan.',
  ] },
  { id: 129, title: 'Truk Katyusha dan kamera drone untuk artileri', items: [
    'Kendaraan baru: truk Katyusha BM-13 dengan 16 roket 132 mm di atas rel. Pilih di garasi atau sebelum pertempuran; seperti artileri, mulainya paling belakang.',
    'Tekan TEMBAK sekali untuk meluncurkan roket beruntun, tekan lagi untuk berhenti. Roket di rel berkurang satu per satu dan diisi kembali satu per satu.',
    'Peluncur Katyusha hanya bisa berputar 35° ke kiri dan kanan: arahkan truknya ke sasaran. Sebaran roket lebih luas daripada artileri 155 mm.',
    'Bidikan artileri punya dua mode kamera: inframerah dan drone analog berwarna dengan semut dan garis. Ganti dengan tombol KAMERA.',
  ] },
  { id: 128, title: 'Tabrak musuh, isi amunisi di base, dan artileri lebih kuat', items: [
    'Menabrak tank musuh dalam kecepatan tinggi kini merusaknya: rantai, skirt, mesin, dan kru. Makin cepat dan makin berat tank Anda, makin besar kerusakannya; tank Anda sendiri juga kena sedikit.',
    'Kembali ke base dan pelankan tank: amunisi terisi otomatis sampai penuh. Letak base ditandai di minimap dan peta.',
    'Peluru artileri 155 mm jauh lebih merusak dan jangkauan ledakannya lebih luas, terhadap tank maupun bangunan.',
    'Bidikan artileri memakai kamera inframerah: kendaraan yang panas tampak putih menyala.',
    'Papan skor baru untuk pertempuran tim: biru dan merah, sisa tank, waktu, dan kesempatan Anda.',
    'Suara kru yang putus-putus saat pertempuran ramai diperbaiki.',
    'Musik latar diganti dengan tema perang sinematik: 2 lagu menu dan 5 lagu pertempuran.',
  ] },
  { id: 127, title: 'Semak direbahkan mengikuti bentuk tank', items: [
    'Semak kamuflase kini berupa ranting potong yang direbahkan mengikuti pelat, diikat tali, naik di atas kotak, dan menjuntai di tepi bodi. Di sisi tegak, ranting tergantung ke bawah. Berlaku di semua kendaraan, dan letak semak yang sudah Anda pasang tetap sama.',
    'Bayangan di bawah ranting lebih pekat dan berpola daun, dan daun di dekat pelat ikut berdebu.',
  ] },
  { id: 126, title: 'Pohon lebih realistis dan semak yang menyatu dengan tank', items: [
    'Pohon di peta dibuat ulang: cemara dan pohon berdaun lebar dengan daun, jarum, dan kulit kayu dari foto asli. Pohon tetap bergoyang tertiup angin dan bisa ditumbangkan.',
    'Semak kamuflase kini menyatu dengan tank: ranting bawahnya rebah di atas pelat, pelat di bawahnya teduh dan berdebu dengan daun yang jatuh, dan ujung daunnya bergerak tertiup angin.',
    'Kotak hitam yang kadang muncul di layar saat melihat rumput sudah diperbaiki.',
  ] },
  { id: 125, title: 'Semak kamuflase lebih realistis', items: [
    'Semak di tank dibuat ulang: ranting kayu bercabang dengan daun kecil dari foto asli, warna hijau alami, bagian dalam yang gelap, dan sedikit daun kering. Tombol Ganti bentuk memberi empat jenis: daun lebar rimbun, konifer, daun lebar dengan daun kering, dan campuran. Letak semak yang sudah Anda pasang tetap sama.',
  ] },
  { id: 124, title: 'Gambar kendaraan di garasi, tarikan rantai, dan laras yang menembus bodi', items: [
    'Laras tidak lagi menembus kabin, knalpot, atau bodi, di semua kendaraan. Meriam terangkat dulu sebelum turret berputar melewati penghalang, juga di Garasi.',
    'Saat gas diinjak, roda gigi penggerak kini menarik rantai dengan kuat. Penggerak depan: bagian atas rantai langsung tegang dan lurus. Penggerak belakang: bagian bawah yang tegang, bagian atas mengendur. Saat mengerem atau mundur, sebaliknya.',
    'Pilihan kendaraan di Garasi kini menampilkan bentuk tiap kendaraan. Gambarnya ikut berubah saat kamuflase, cat, atau rancangan Bengkel diubah.',
  ] },
  { id: 123, title: 'Pilih tank dengan gambar', items: [
    'Di 10 vs 10, panel pilihan tank kini menampilkan bentuk tiap kendaraan, lengkap dengan kamuflase dan cat Anda. Rancangan Bengkel tampil sesuai bentuk terakhirnya.',
  ] },
  { id: 122, title: 'Mode 10 vs 10 dan rantai besi', items: [
    'Mode baru 10 vs 10: dua tim berisi 10 tank. Bisa dimainkan sendiri (Pilih mode) atau bersama lewat Multiplayer. Kursi yang tidak diisi pemain otomatis dikemudikan AI.',
    'Setiap peserta punya 3 kesempatan. Setelah tank hancur, pilih tank berikutnya: M1 Abrams, truk artileri, atau rancangan Bengkel Anda. Jika kesempatan habis, Anda menonton rekan satu tim.',
    'Di 10 vs 10 dan PvP, truk artileri otomatis mulai paling belakang, jauh di belakang tank lain.',
    'Tank yang hancur oleh tembakan pertama kini tercatat sebagai kill penembaknya, di semua mode.',
    'Rantai semua tank kini tampak seperti besi tuang: permukaan yang menyentuh tanah mengilap karena aus, sela-selanya berkarat dan kotor. Rantai rancangan Bengkel juga bergambar baru.',
    'Garis terang yang melintang di depan dan belakang rantai M1 sudah hilang, di dalam game, di logo, dan di ikon aplikasi.',
  ] },
  { id: 121, title: 'Pemberitahuan update dalam bahasa Anda', items: [
    'Daftar "Yang baru" sebelum mengunduh update kini tampil dalam bahasa pilihan Anda: Indonesia, Inggris, atau Rusia.',
  ] },
  { id: 120, title: 'Catatan update lama diterjemahkan', items: [
    'Semua catatan update sejak rilis pertama kini tersedia dalam bahasa Inggris dan Rusia, mengikuti pilihan bahasa Anda.',
  ] },
  { id: 119, title: 'Pilihan bahasa', items: [
    'Pilihan bahasa di menu utama dan Pengaturan: Indonesia, Inggris, atau Rusia. Menu, HUD, bengkel, dan pesan pertempuran ikut berganti saat itu juga.',
    'Suara kru tetap memakai rekaman yang sama.',
  ] },
  { id: 118, title: 'Undo dan redo di bengkel', items: [
    'Bengkel: tombol Undo dan Redo di kiri atas untuk membatalkan atau mengulangi perubahan rancangan, sampai 100 langkah.',
    'Satu geseran slider dihitung satu langkah. Reset dan ganti model juga bisa dibatalkan. Di komputer: Ctrl+Z dan Ctrl+Y.',
  ] },
  { id: 117, title: 'Ukuran bogie bisa diatur', items: [
    'Bengkel, tab Gerak: slider Ukuran bogie beserta rodanya membesarkan atau mengecilkan roda, lengan, dan rangka sekaligus.',
    'Rangkanya saja (0,6 sampai 1,6 kali) dan jarak dua roda di dalam satu bogie juga bisa diatur sendiri.',
  ] },
  { id: 116, title: 'Jarak bogie, panjang rantai, posisi transmisi', items: [
    'Bengkel, tab Gerak: jarak antar bogie dan letaknya bisa diatur, begitu juga panjang rantai dan geser maju mundurnya.',
    'Transmisi bisa ditaruh di depan atau belakang, atau digeser halus di tab Posisi. Roda gigi penggerak rantai ikut pindah ke ujung terdekat.',
  ] },
  { id: 115, title: 'Jumlah bogie bisa diatur', items: [
    'Bengkel, tab Gerak: pada susunan bogie, slider jumlah roda kini menambah atau mengurangi satu bogie (dua roda) tiap langkah, dari 1 sampai 5 bogie per sisi.',
  ] },
  { id: 114, title: 'Bogie Sherman bergerak', items: [
    'Lengan bogie kini ikut naik turun bersama tiap roda saat melewati gundukan, dan pegas volutnya ikut tertekan.',
    'Kalau sebuah roda copot, lengannya menggantung.',
  ] },
  { id: 113, title: 'Laras bisa digeser', items: [
    'Bengkel, tab Posisi: pilih Laras + mantlet untuk menggeser meriam ke kiri, kanan, atas, bawah, maju atau mundur, lewat slider atau dengan menyeret titiknya.',
    'Bidikan ikut menyesuaikan: peluru dari laras yang tidak di tengah tetap mengarah ke titik bidik.',
    'Rekoil mengikuti posisi meriam: makin tinggi makin mengangguk, dan meriam yang tidak di tengah ikut memuntir badan kendaraan saat menembak.',
  ] },
  { id: 112, title: 'Roda Sherman dan geser rol satu per satu', items: [
    'Bengkel, tab Gerak: model roda jalan bisa diganti: pelat datar, jari-jari (Sherman awal), cekung pres (Sherman akhir) atau berlubang (T-34).',
    'Susunan baru Bogie berpasangan seperti Sherman, lengkap dengan pegas volut. Tombol Pasang set Sherman memasang semuanya sekaligus, juga di half-track.',
    'Bengkel, tab Gerak: setiap rol penahan rantai kini bisa digeser sendiri-sendiri, lewat slider atau dengan menyeret titiknya di model.',
    'Rol tidak bisa saling menabrak. Tombol Ratakan mengembalikan semua rol ke jarak yang sama.',
  ] },
  { id: 111, title: 'Roda selang-seling dan rol rantai', items: [
    'Bengkel, tab Gerak: susunan roda jalan kini bisa Selang-seling seperti Tiger I atau Tumpang tindih seperti Tiger II, juga untuk half-track.',
    'Bengkel, tab Gerak: jumlah rol penahan rantai atas kini bisa diatur, dari 0 sampai 8 per sisi.',
    'Jarak antar rol, posisi maju atau mundur, dan tingginya juga bisa diatur. Tombol Otomatis mengembalikan susunan awal.',
    'Rantai yang kendor bertumpu di rol yang Anda pasang: rol sedikit membuatnya lebih melorot, rol banyak membuatnya lebih rata.',
  ] },
  { id: 110, title: 'Rantai kendor', items: [
    'Bagian atas rantai kini menggantung karena beratnya sendiri dan bertumpu di roda, seperti rantai sungguhan.',
    'Rantai mengencang dan mengendur saat gas, rem dan melewati gundukan, dan bergetar saat melaju.',
    'Tank gaya Perang Dunia II lebih kendor, tank modern lebih kencang. Berlaku juga untuk tank musuh dan pemain lain.',
    'Permukaan baja kini lebih halus. Di pembaruan sebelumnya terlalu kasar.',
  ] },
  { id: 109, title: 'Cahaya di sisi tank', items: [
    'Pelat samping M1 kini gelap saat membelakangi matahari, sama seperti bagian tank lainnya. Dulu tetap terang.',
    'Rantai tank rancangan juga kini diterangi dari arah yang benar.',
  ] },
  { id: 108, title: 'Grafik baru dan knalpot', items: [
    'Sungai punya tepi dangkal yang tembus pandang dan berbuih. Di grafik High dan Ultra air memantulkan jembatan, pohon dan tebing seperti cermin.',
    'Tanah, tembok, jalan dan baja tampak bertekstur. Tepi sungai dan tanah saat hujan menjadi gelap dan mengilap.',
    'Bayangan makin lembut bila jauh dari bendanya. Daun dan rumput menyala saat membelakangi matahari, dan jaring cahaya muncul di dasar sungai.',
    'High dan Ultra: berkas cahaya di kabut dan bayangan halus di sudut-sudut. Atur di Grafik, Efek cahaya. Bila HP terasa berat, pilih Mati.',
    'Semua kendaraan rancangan punya knalpot yang detail, dan asapnya keluar dari ujung pipa sesuai jenis mesin dan gas.',
    'Knalpot bisa dipindah di bengkel, tab Posisi: di pelat belakang atau di atas dek.',
    'Waktu bertahan di air dalam kini 20 detik (sebelumnya 15).',
  ] },
  { id: 107, title: 'Torsi dan tanjakan', items: [
    'Torsi di kecepatan rendah lebih besar untuk semua kendaraan, dan bertambah lagi saat menanjak, maju maupun mundur.',
    'Rantai dan ban kini mencengkeram saat menanjak di lumpur, pasir dan dasar sungai, jadi tank bisa keluar dari sungai.',
    'Tarikan di jalan datar sedikit lebih cepat. Kecepatan maksimum tidak berubah.',
  ] },
  { id: 106, title: 'Peta 3,2 km', items: [
    'Peta kini 3,2 × 3,2 km, empat kali lebih luas. Misi lama tetap di tempatnya, di bagian tengah.',
    'Tempat baru: Kota gurun, Kota selatan, Desa barat, Desa hutan dan Lapangan terbang dengan landasan pacu.',
    'Jalan lingkar menghubungkan semua daerah luar, dengan dua penyeberangan sungai dangkal baru. Hutan dan gunung juga bertambah.',
    'Ketuk peta kecil untuk membuka peta penuh dengan nama tempat, ketuk lagi untuk menutup.',
    'Misi tempur kini juga bisa dimulai di sekitar kota dan desa baru.',
    'Artileri 155 mm menjangkau sekitar 3,1 km. Co-op dan PvP: semua pemain harus memakai versi ini.',
  ] },
  { id: 105, title: 'Truk artileri 155 mm', items: [
    'Kendaraan baru di Garasi: truk artileri 6x6 dengan howitzer 155 mm. Desain bengkelmu tetap tersimpan.',
    'Tombol ARTILERI membuka bidikan dari atas: geser untuk memilih sasaran, lalu tembak dengan lintasan tinggi dari sekitar 230 m sampai ujung peta.',
    'Truk harus berhenti dan menurunkan kaki penahan dulu. Layar menampilkan jarak, waktu terbang, muatan, elevasi dan lingkaran sebaran.',
    'HE 155 mm biasanya menghancurkan tank jika kena langsung, dan sering memutus rantai dari jarak 3 m. Truk ini hanya membawa HE dan asap, tanpa senapan mesin.',
    'Di Bengkel tank: kabin truk, dudukan meriam terbuka dan howitzer 155 mm bisa dipakai di desain sendiri.',
  ] },
  { id: 104, title: 'Ban mengikuti bentuk pijakan, indikator tank sesuai model', items: [
    'Ban kini kempes tepat di bagian yang menginjak: melekuk di batang kayu, tepi tangga dan puing, dan sejajar dengan tanjakan.',
    'Roda ban menggelinding naik lewat tepi rintangan, tidak lagi menunggu porosnya sampai di atasnya.',
    'Indikator tank di HUD digambar dari model 3D tank yang dipakai: lambung, turret, laras, rantai dan roda, termasuk tank buatan bengkel.',
    'Panel Tes suspensi menampilkan nama suspensi yang benar.',
  ] },
  { id: 103, title: 'Roda pemain lain di mode online', items: [
    'Ban kendaraan pemain lain kini ikut gepeng, memantul dan miring saat berbelok, seperti di layar pemainnya sendiri.',
    'Roda dan rantai tank pemain lain mengikuti bentuk tanah di bawahnya.',
  ] },
  { id: 102, title: 'Ban karet yang elastis', items: [
    'Karet ban kendaraan roda dan half-track melentur: pipih di titik pijak dan dinding sampingnya menggembung.',
    'Makin berat bebannya, makin gepeng bannya. Setelah melompat atau melewati puing, ban memantul kembali.',
    'Saat berbelok, karet ban ikut miring ke samping.',
    'Posisi roda untuk suspensi pada tank buatan bengkel kini sama persis dengan yang terlihat.',
  ] },
  { id: 101, title: 'Ban, fender dan sambungan jalan', items: [
    'Ban tidak lagi menembus fender. Ruang di atas ban lebih tinggi, dan suspensi berhenti sebelum ban menyentuh fender.',
    'Debu pada ban dan roda kini merata melingkar, jadi warnanya tidak berubah saat roda berputar.',
    'Celah tembus pandang antara ban dan pelek ditutup.',
    'Jalan aspal ke desa menyempit lalu melebur ke jalan tanah. Persimpangan jalan desa menyatu dengan sudut membulat.',
    'Ujung jalan aspal di pangkalan dan kawasan industri, serta ujung jalan ladang, memudar halus.',
  ] },
  { id: 100, title: 'Puing bangunan padat: bisa diinjak dan menahan peluru', items: [
    'Tumpukan puing di tepi jalan dan reruntuhan bangunan yang hancur kini padat. Roda dan rantai naik di atasnya, tidak lagi menembus.',
    'Setiap roda mengikuti bentuk puing, jadi suspensi dan badan tank ikut bergoyang.',
    'Puing yang jatuh di bawah tank mengangkatnya perlahan, tidak melemparnya.',
    'Peluru, HEAT, HE, senapan mesin dan granat asap berhenti di puing, jadi tumpukan puing bisa dipakai berlindung.',
    'Peluru HE menghancurkan puing. Satu atau beberapa tembakan membersihkan tumpukan, juga di co-op dan PvP.',
  ] },
  { id: 99, title: 'Mode build di semua misi', items: [
    'Tank rancangan sendiri kini bisa dipakai di semua mode: Misi tempur, Bertahan hidup, Kampanye, Co-op, dan PvP.',
    'Tombol "Bengkel tank" ada di menu jeda semua mode. Di misi sendirian, pertempuran berhenti selama Anda membangun. Di mode online, pertempuran tetap berjalan.',
    'Di misi, kerusakan serta amunisi dan perlengkapan yang terpakai ikut terbawa ke tank baru. Bila rancangan tidak berubah, tank tetap yang lama.',
    'Di PvP, tank yang diubah kembali muncul di pangkalan tim.',
  ] },
  { id: 98, title: 'Emosi suara kru: tenang, tegang, panik', items: [
    'Suara kru kini mengikuti keadaan. Tenang saat aman, tegang saat musuh terlihat, dan panik saat tank tertembus, terbakar, kehilangan kru, atau dikepung.',
    'Setelah keadaan aman, kru perlahan kembali tenang dalam waktu sekitar setengah sampai satu menit.',
    'Rekaman baru untuk kalimat yang paling sering terdengar: musuh terlihat dan arah jam, menembak, isi ulang, kena tembak, target kena, target hancur, dan mundur.',
    'Saat tenang, arahan bidik dan jarak diucapkan biasa, tidak lagi diteriakkan.',
  ] },
  { id: 97, title: 'Detail body, turret & roda, seruan "Target hit!", kursi penembak & kamera bidik bisa digeser', items: [
    'Panser beroda: ruang di antara fender kini berisi panel, pintu kompartemen, kisi ventilasi, jeriken, sekop, linggis, baut, dan pijakan. Sudut depan dan belakang lambung juga terisi panel dengan pintu, kisi, lampu, dan kait derek. Pilih Lengkap, Panel polos, atau Tanpa di tab Gerak.',
    'Sisi body dan turret semua rancangan kini punya kotak simpan, kabel derek, sekop & palu, jeriken, terpal gulung, kisi, lubang tembak, pegangan, dan sambungan las. Bisa dimatikan di bagian perlengkapan tambahan.',
    'Komandan sekarang selalu berseru "Target hit!" saat peluru meriam Anda mengenai musuh.',
    'Tab Posisi: kursi penembak bisa digeser di dalam turret, termasuk ke sisi lain meriam.',
    'Tab Posisi: kamera bidik bisa digeser maju/mundur, kiri/kanan, dan naik/turun. Titiknya berwarna biru.',
  ] },
  { id: 96, title: 'Garasi: geser bagian tank, fender bulat, kabin pengemudi & rem moncong baru', items: [
    'Tab baru "Posisi": geser turret, kabin pengemudi, mesin, kubah komandan, palka, optik, dan kotak peralatan dengan slider, atau seret titiknya langsung di model.',
    'Fender roda bulat yang mengikuti ban (bawaan baru), bisa diganti kotak atau tanpa fender di tab Gerak.',
    'Kabin pengemudi menonjol dengan kaca dan armor sendiri, atau palka rata. Kursi pengemudi ikut bergeser.',
    'Mesin bisa digeser maju/mundur: kisi, knalpot, amunisi, dan titik berat ikut menyesuaikan.',
    'Laras & rem moncong dibuat ulang sebagai logam padat: rongga laras, dinding dalam, dan lubang gas sungguhan, tidak lagi tembus pandang.',
    'Tab Bentuk: slider untuk menggeser seluruh bentuk sekaligus. Turret bentuk bebas bisa dipusatkan ke porosnya. Kubah komandan kasemat bentuk bebas tidak lagi melayang.',
  ] },
  { id: 95, title: 'Track tidak lagi tembus ke rintangan', items: [
    'Bagian bawah track kini mengikuti tanah di sepanjang track, bukan hanya di bawah roda: di atas puncak gundukan atau tepi tangga yang ada di antara dua roda, track melentur ke atas, tidak menembusnya.',
    'Bagian track yang miring di depan (ke idler) dan di belakang (ke sprocket) ikut menapak: saat naik tangga, bagian itulah yang lebih dulu memanjat, sehingga tank mulai mendongak sebelum tangga masuk ke bawah lambung.',
    'Roda langsung naik saat menabrak tepi tangga, tanpa jeda yang membuatnya masuk beberapa cm.',
    'Diukur di peta Tes suspensi (gundukan + tangga 30/50/80 cm, 26 detik): track paling dalam masuk 2 cm, sebelumnya sampai 29 cm.',
  ] },
  { id: 94, title: 'Peta tes khusus, mode realistis & komandan yang memandu bidikan', items: [
    'Dua peta khusus menggantikan mode tes lama: "Tes suspensi" (hanya lintasan uji di lapangan datar sendiri) dan "Lapangan tembak" (garis tembak, papan jarak 100–2000 m, target semua jenis tank). Keduanya jauh dari peta utama: tanpa pohon, bangunan atau sungai.',
    'Mode realistis (Pengaturan): musuh tidak tampil di peta mini. Komandan yang melacak semua musuh yang pernah terlihat kru dan memandu Anda lewat suara.',
    'Komandan memandu bertahap seperti auto-aim versi suara: arah jam + jarak bila musuh di luar layar atau jauh dari bidikan, lalu "Left!/Right!", lalu koreksi kecil "A little left!", "Stop! You\'re past him!" bila kebablasan, dan perintah tembak saat tepat. Musuh yang sedang membidik Anda didahulukan.',
    'Suara arahan baru (10 kalimat) dari komandan yang sama.',
  ] },
  { id: 93, title: 'Suara kru lewat radio', items: [
    'Suara kru kini terdengar seperti radio militer: frekuensi dipersempit, sedikit pecah, desis pembawa selama bicara dan bunyi squelch "kssh" saat tombol bicara dilepas.',
    'Bisa dikembalikan ke interkom bersih: Pengaturan → Suara kru → Interkom bersih.',
  ] },
  { id: 92, title: 'Jarak antar gandar & kru menuntun bidikan', items: [
    'Garasi → Gerak (kendaraan roda): slider "Jarak depan–belakang" mengatur jarak antar gandar, dari ban hampir bersentuhan sampai gandar terdepan/terbelakang di ujung lambung; tombol "Otomatis" mengembalikan susunan bawaan.',
    'Slider "Jarak samping" mendorong roda keluar dari lambung (sampai 60 cm tiap sisi, lengkap dengan poros dan spatbor): jejak lebih lebar = lebih stabil di tikungan dan lereng.',
    'Kru menuntun bidikan seperti auto-aim versi suara: komandan memilih musuh yang terlihat di layar dan paling dekat dengan crosshair, lalu mengarahkan "Left / Right / Up / Down" sampai tepat, kemudian memberi perintah tembak untuk peluru yang dimuat.',
    'Saat musuh masuk jangkauan, komandan menyebut arah jam dan jaraknya ("Tank! Two o\'clock! Eight hundred!"). Musuh di belakang tetap diperingatkan.',
  ] },
  { id: 91, title: 'Perbaikan: setir, tepi sungai, suspensi & kru tidak cerewet', items: [
    'Setir kendaraan roda (8x8) dan half-track tidak lagi terbalik saat mundur: stik ke kanan = hidung ke kanan, sama seperti tank. Roda depan kini juga terlihat berbelok ke arah yang benar.',
    'Kendaraan roda tidak lagi macet di lumpur tepi sungai (dulu hambatannya lebih besar dari cengkeraman roda). Dasar sungai kini seperti tanah basah: semua kendaraan bisa naik keluar dari sungai ke tepian.',
    'Suspensi: melewati tangga/tepi tinggi tidak lagi melempar lambung (dulu sampai miring 43° dan memantul). Pegas mentok kini meredam, roda naik ke tepi mengikuti bentuk rodanya.',
    'Kru jauh lebih jarang bicara: hanya saat ada kejadian. Obrolan biasa (laporan, arahan, perintah tembak) dilewati bila interkom baru saja dipakai; arahan kiri/kanan hanya saat membidik lewat sight; laporan posisi berkala dihapus. Peringatan penting (kena, kebakaran, kru KO) tetap selalu terdengar.',
  ] },
  { id: 90, title: 'Suara kru baru: panik, di dalam kabin tank + arahan komandan', items: [
    'Semua suara kru diganti: lebih keras, berteriak panik pada saat genting, dan terdengar dari dalam kabin baja tank (gema pendek, headset interkom, dengung mesin).',
    'Komandan mengarahkan gunner ke target: "Left! / Right! / Higher! / Lower!" sesuai arah laras Anda, lalu "On target!" saat sudah tepat.',
    'Peringatan musuh di belakang: "Behind us!" + arah putar turret terpendek.',
    'Laporan posisi musuh: arah jam + jarak ("Two o\'clock! — Range, eight hundred!"), saat musuh muncul lagi dan berkala.',
    'Bila musuh membidik Anda lebih dari 3 detik saat tank diam, komandan menyuruh driver pindah: "Driver, back up! They\'ve spotted us!".',
    'Semua arahan komandan bisa dimatikan di Pengaturan → Arahan komandan ke target.',
  ] },
  { id: 89, title: 'Mode tes: lintasan suspensi & lapangan uji armor', items: [
    'Mode baru "Mode tes" di menu Main. Tank Anda (termasuk rancangan Bengkel) bisa diuji tanpa musuh, amunisi tak terbatas.',
    'Lintasan suspensi beton: gelombang kecil, gundukan selang-seling (roll), tangga 30/50/80 cm, batang kayu, lompatan 1,4 m, dan tanjakan 20°/30°/40°. Rintangan benar-benar dilindas tiap roda.',
    'Panel MODE TES (kiri, di bawah peta) menampilkan kecepatan, pitch, roll, beban (g), roda yang menapak, dan tekanan pegas dibanding travel suspensi — termasuk tanda MENTOK saat pegas habis. Cocok untuk membandingkan jenis suspensi di Bengkel.',
    'Lapangan armor: pilih target (tank standar + semua preset Bengkel), jarak 100/250/500/1000 m, dan sudut 0°–180°. Setiap tembakan dicatat: hasil, peluru, jarak, zona, sudut, armor efektif vs penetrasi. Target dipulihkan 2,5 detik setelah kena.',
    'Tombol Lintasan suspensi / Lapangan armor memindahkan Anda dengan tank yang utuh kembali.',
  ] },
  { id: 88, title: 'Perbaikan: game membeku (terutama di Kampanye)', items: [
    'Game tidak lagi membeku saat tank (pemain atau musuh) melewati jalan tanah antar rumah: permukaan baru itu belum punya nilai untuk suara track, sehingga audio error setiap frame dan gambar berhenti. Paling sering terjadi di misi Kampanye "Desa sunyi".',
    'Pengaman tambahan: kesalahan pada suara tidak bisa lagi menghentikan game.',
  ] },
  { id: 87, title: 'Tidak lagi terjepit pohon saat spawn', items: [
    'Titik spawn (pemain, musuh, rekan co-op) kini mencari tempat tanpa pohon dalam 6,5 m. Di hutan lebat yang tidak ada celahnya, pohon yang menempel di badan tank langsung tumbang saat spawn.',
    'Tank yang terjepit pohon dari posisi diam kini bisa mendorongnya roboh: tahan gas atau belok ~1 detik sambil menempel pohon (dulu pohon hanya roboh bila ditabrak > 3 km/j).',
  ] },
  { id: 86, title: 'Musuh memakai semua jenis tank dari Bengkel', items: [
    'Musuh kini acak dari 7 jenis: tank standar + semua preset Bengkel (Medium PD II, Heavy PD II, MBT modern, MBT rendah + autoloader, penghancur tank kasemat, panser roda 8x8) — dengan armor, meriam, mesin dan kecepatan masing-masing.',
    'AI menyesuaikan diri: penghancur tank mengarahkan lambung ke target dan mundur dengan gigi mundur; tank dengan turret lambat (PD II) berhenti saat meriam siap lalu menembak.',
    'Bidikan AI dan bidikan pemain (sight, garis jarak) kini memakai kecepatan peluru meriam Bengkel yang sebenarnya — meriam lambat tidak lagi meleset karena elevasi meriam standar.',
    'Di co-op, rekan melihat jenis tank musuh yang sama (rancangan ikut terkirim).',
  ] },
  { id: 85, title: 'Ford & kamuflase multiplayer', items: [
    'AI musuh juga menyeberang lewat ford (bagian sungai yang dangkal ~0,5 m) bila ford lebih dekat dari jembatan — titik antre, lurus ke garis tengah, lalu menyeberang.',
    'Kamuflase dan bush pemain lain di multiplayer: diuji ulang lewat koneksi nyata (host ↔ klien) — pola cat dan bush terlihat di kedua HP.',
    'Peringatan baru saat bergabung bila versi game host dan pemain berbeda: HP dengan versi lama tidak mengirim cat & bush, sehingga tanknya tampak polos. Perbarui SEMUA HP ke versi terbaru.',
  ] },
  { id: 84, title: 'AI musuh menyeberang lewat jembatan', items: [
    'Musuh yang targetnya di seberang sungai menuju titik antre di depan jembatan (atau ford), meluruskan diri ke garis tengah, lalu menyeberang lurus mengikuti dek sampai turun di seberang.',
    'Tidak lagi memotong serong dari mulut jembatan (dulu bisa jatuh dari tepi dek ke sungai). Di atas dek, air di samping dan pagar jembatan tidak membuatnya berbelok; bila macet, mundurnya lurus.',
    'Menyeberang satu per satu: musuh menunggu bila ada tank lain < 16 m di depannya di jembatan. Musuh yang sudah di dek tetap menyelesaikan penyeberangan meski sedang bertempur.',
  ] },
  { id: 83, title: 'AI musuh menghindari air', items: [
    'Musuh melihat lebih jauh ke depan saat melaju (10–30 m, tiga arah) dan berhenti lalu berbelok menjauh bila ada air dalam (> 0,8 m) — tidak lagi menerobos setengah gas.',
    'Musuh tidak mundur ke air, tidak pernah memilih titik tujuan di sungai, dan tetap menyeberang lewat jembatan atau ford (dangkal ~0,5 m).',
    'Rem pengaman: gas dimatikan bila air dalam tepat 6 m di depan. Musuh yang terlanjur di air langsung mencari daratan terdekat dengan gas penuh.',
  ] },
  { id: 82, title: 'Tenggelam, tembak ke air, manuver lebih gesit, jalan ke jalan raya', items: [
    'Tank yang masuk air dalam (>1,2 m) hancur dalam 15 detik: peringatan "TANK TENGGELAM" saat masuk, hitung mundur 10-5-3-2-1 dan penanda TENGGELAM di HUD.',
    'Peluru kini menembus permukaan air dan bisa mengenai tank musuh di dalam air (sampai ~6 m di bawah air; penetrasi berkurang 6 % per meter air).',
    'Manuver tank lebih gesit: akselerasi 0-30 km/j 2,8 s (dari 3,8 s), belok saat melaju ~26°/s (dari ~14°/s), putar di tempat ~59°/s (dari ~36°/s).',
    'Jalan paving rumah kini tersambung ke jalan raya: setiap rumah dalam 40 m dari jalan raya punya jalan masuk sendiri, kelompok rumah yang lebih jauh tetap tersambung (≤ 90 m).',
  ] },
  { id: 81, title: 'Kota bekas perang, jalan rumah, audio bersih & perbaikan', items: [
    'Semua mobil parkir dihapus: diganti tumpukan puing bangunan (beton, bata, besi beton) dan sedikit bangkai mobil hangus berkarat.',
    'Jalan paving batu di sekeliling setiap rumah dan jalan penghubung antarrumah; paving miring mengikuti tanah, tank berjalan di atasnya (tidak amblas).',
    'Bangunan kini bisa dilewati di sampingnya: area tabrak mengikuti denah dinding sebenarnya, bukan kotak penuh (atap menjorok, teras, sudut rumah L tidak lagi menghalangi).',
    'Pengaturan grafis baru "Jejak roda": Mati / Pendek / Normal (Very Low & Low: Pendek). Jejak roda juga lebih ringan: hanya bagian yang berubah yang dikirim ke GPU.',
    'Noise audio diperbaiki: tank di belakang menu tidak lagi menderu, angin dibuat ulang (halus, tanpa desis), limiter di keluaran agar tidak pecah di HP, 4 file suara tembakan/ledakan yang clipping diperbaiki.',
    'Hit camera kini terlihat saat aim (sebelumnya tertutup bingkai hitam teropong).',
    'Multiplayer: kamuflase (pola cat) dan bush pemain lain kini terlihat.',
  ] },
  { id: 80, title: 'Suara kru baru: AI Kokoro, sangar & ekspresif', items: [
    'Semua 107 baris suara kru dibuat ulang dengan model suara AI Kokoro-82M: suara pria yang berat dan natural, berbeda untuk tiap awak.',
    'Lebih sangar: nada lebih rendah, suara lebih "besar", sedikit serak, lewat interkom tank yang kasar.',
    'Lebih ekspresif: naik-turun intonasi dibesarkan 2×, dan teriakan pada saat genting (kontak, perintah tembak, tertembak, kebakaran).',
    'Lebih tegas seperti di medan perang: perintah diucapkan cepat dan menghentak, jeda antarkata dipersingkat.',
  ] },
  { id: 79, title: 'Atap turret & kubah komandan diperbaiki', items: [
    'Atap turret tidak lagi terbalik/tenggelam ke bawah (terjadi pada turret kotak bersudut terpotong, mis. Panser roda 8x8 dan kasemat): tepi yang tersalip pelat tetangga kini dilipat dengan benar.',
    'Kubah komandan, palka pengisi, dan sight penembak kini duduk di permukaan atap yang sebenarnya: ikut naik-turun saat turret ditinggikan/direndahkan atau dibentuk bebas, dan digeser ke tengah bila tempat biasanya di luar atap.',
  ] },
  { id: 78, title: 'Grafis lebih realistis, tetap ringan', items: [
    'Kabut ketinggian: lembah dan cakrawala berkabut tipis, bukit lebih jelas; dihitung di shader yang sudah berjalan, tanpa pass tambahan.',
    'Hamburan cahaya matahari: kabut ke arah matahari berwarna hangat keemasan (paling terasa pagi dan sore), menjauhi matahari tetap kebiruan.',
    'Gradasi warna sinematik (kontras lembut, bayangan sedikit dingin, sorotan hangat) saat pasca-proses mati, dipasang langsung di shader sehingga gratis di HP low-end.',
    'Bayangan kontak lembut di bawah semua tank dan kendaraan; di preset tanpa bayangan, tank tidak lagi terlihat melayang (2 draw call untuk semuanya).',
    'Preset tanpa refleksi langit mendapat cahaya ambien langit (biru dari atas, pantulan hangat dari tanah) sehingga bangunan dan tank tidak gelap datar.',
    'Warna kabut senja kini mengikuti langit: bukit di kejauhan tidak lagi tampak putih menyala saat matahari terbenam.',
  ] },
  { id: 77, title: 'Logo baru', items: [
    'Logo dan ikon aplikasi baru yang sesuai tema game: M1 Abrams dari game sendiri saat senja, lingkaran garis bidik merah ala sight gunner, tulisan STEEL (baja) & FRONT (amber) dan slogan "Rancang · Tembus · Taklukkan".',
  ] },
  { id: 76, title: 'Ganti & reset model diperbaiki, suara kru lebih mirip GHPC', items: [
    'Tombol model dasar (MBT, kasemat, 8x8, half-track, dst.), Reset model, Bentuk bebas dan Hapus semak kini bekerja di HP: konfirmasinya memakai kotak dialog game sendiri (kotak konfirmasi bawaan tidak muncul di aplikasi Android sehingga tombol tidak berbuat apa-apa).',
    'Suara kru disetel ulang mengikuti video: nada teriakan sekitar 340–390 Hz dengan lengkung naik-turun di tiap kata, suara lebih bersih, dan nada radio yang terpusat di 600–2400 Hz.',
  ] },
  { id: 75, title: 'Sight gunner gaya GHPC & bullet drop terlihat', items: [
    'Sight gunner baru: lensa bulat di rumah hitam, garis bidik merah menyala, jarak laser 4 digit di bawah garis bidik (---- bila tidak ada pantulan, jarak battlesight ditampilkan kecil).',
    'Skala jatuhnya peluru: tanda 10, 15, 20, 25… (ratusan meter) di bawah titik bidik, dihitung dari balistik peluru yang termuat. Pakai tanda itu bila target lebih jauh dari jarak yang diukur.',
    'Peluru meriam meninggalkan jejak bercahaya yang memudar dalam 1,6 detik, jadi lengkung jatuhnya peluru terlihat jelas. Tracer tetap terlihat walau jauh atau saat zoom.',
    'Mode termal kini hijau seperti layar fosfor.',
  ] },
  { id: 74, title: 'Suara kru lebih ekspresif (gaya GHPC)', items: [
    'Semua suara kru dibuat ulang agar terdengar berteriak lewat interkom: nada lebih tinggi, naik-turun kuat di setiap kata, lebih cepat dan terpotong-potong, dengan desis radio.',
    'Komando tembak ala kru tank AS: komandan "Tank! Two o\'clock!" → "Gunner! Sabot! Tank!" (sesuai peluru yang termuat: Sabot / Heat / H E) → penembak "Identified!" → "On the way!" → pengisi "Up!" → "Target! Cease fire!" atau "Re-engage!".',
    'Kalimat baru dan lebih banyak variasi (107 rekaman, sebelumnya 81), mis. "We\'re hit! We\'re hit!", "Fire! Fire! Fire!", "Left track! We lost the left track!".',
  ] },
  { id: 73, title: 'Fisika rekoil nyata, pilihan model di bengkel, grafis lebih ringan', items: [
    'Fisika: titik berat dan inersia dihitung dari rancangan (letak pelat, mesin, turret, berat laras). Rekoil memutar lambung sebesar momentum peluru × tinggi meriam ÷ (massa × inersia). Meriam besar di lambung pendek dan ringan membuat bagian depan terangkat (uji: Medium PD II 4,2 m + 120 mm L/55 mendongak 22°, roda depan lepas dari tanah 0,55 detik); M1 Abrams tetap seperti sebelumnya.',
    'Meriam panjang dan berat menggeser titik berat ke depan, sehingga kendaraan menunduk saat diam. Bengkel memberi peringatan bila rekoil terlalu besar atau titik berat hampir keluar dari roda.',
    'Bengkel: pilihan "Dipakai: M1 Abrams / Rancangan ini" (juga di tengah match dan di Mabar sandbox), daftar model dasar yang bisa dipilih, dan tombol "↺ Reset model" untuk mengembalikan rancangan ke model dasarnya.',
    'Bengkel di tengah match: joystick, tombol sentuh dan tombol "← Menu" tidak lagi muncul di atas garasi.',
    'Grafis lebih ringan: mobil, truk dan jip digabung per material (±29 → ±6 draw call per mobil), dan rumah sejenis digambar sekaligus (instancing). Uji di preset Very Low: 4.136 → 1.108 draw call per frame, tampilan sama.',
  ] },
  { id: 72, title: 'Bengkel tank: tombol lebih simpel dan rapi', items: [
    'Tab bagian (Lambung, Bentuk, Gerak, Mesin, Turret, Meriam, Armor, Ekstra, Kru, Statistik) kini satu baris yang bisa digeser, bukan lagi 3 baris tombol. Tab aktif bergaris bawah, tetap terlihat di atas saat panel digulir, dan otomatis bergeser ke tengah.',
    'Pilihan tampilan (Eksterior / Tebal armor / Modul & kru) menjadi satu tombol segmen.',
    '"Kendarai di Jelajah bebas & Latihan" kini berupa sakelar geser.',
    'Templat awal dilipat di bawah "Mulai dari templat".',
    'Semua tombol di dalam bengkel berbentuk kapsul kecil dengan warna lembut; panel berlatar gelap-buram dengan sudut membulat.',
  ] },
  { id: 71, title: 'HUD Kustom: bilah editor baru yang ringkas dan bisa dilipat', items: [
    'Bilah tombol HUD Kustom kini berupa satu kapsul ringkas. Tanpa pilihan, isinya hanya petunjuk, opasitas semua HUD, ↺ dan Selesai. Setelah sebuah elemen diketuk, isinya berganti menjadi ukuran, pudar dan 👁 sembunyikan.',
    'Tombol "–" melipat bilah menjadi tombol kecil "✎ HUD Kustom" agar tidak menutupi layar; ketuk lagi untuk membukanya. Pilihan ini diingat.',
    'Bilah pindah sendiri ke bawah layar bila elemen yang sedang diedit ada di atas, supaya tidak menutupinya.',
    'Reset meminta konfirmasi (ketuk ↺ dua kali), jadi tata letak tidak terhapus karena salah sentuh.',
  ] },
  { id: 70, title: 'Bengkel: geser kamera, pilih pelat dengan menyentuh tank, slogan baru', items: [
    'Garasi & Bengkel: tombol "✥ Geser" untuk menggeser kamera dengan satu jari; dua jari juga menggeser sambil zoom. "⟲ Pusat" mengembalikan kamera.',
    'Gambar tank sekarang berada di tengah ruang yang tidak tertutup panel.',
    'Bengkel: sentuh pelat armor langsung pada model tank (lambung atau turret) untuk memilihnya. Tab "Bentuk bebas" terbuka di penampang dan titik terdekat, pelat terpilih menyala oranye pada model dan penampangnya digaris kuning.',
    'Deretan tab di bengkel kini berlatar pekat, jadi tidak lagi tumpang-tindih dengan isi panel saat digulir.',
    'Menu utama: slogan baru "RANCANG. TEMBUS. TAKLUKKAN."',
  ] },
  { id: 69, title: 'Mabar sandbox: main bersama dengan tank rancangan sendiri', items: [
    'Multipemain › Mode: "Mabar sandbox" (LAN Android atau relay, 2–10 pemain). Jelajah bebas bersama tanpa AI, bebas saling uji tembak.',
    'Setiap pemain mengendarai rancangan dari Bengkel tank-nya sendiri. Cetak birunya ikut terkirim, jadi bentuk lambung/turret, tebal pelat, ERA, slat, meriam dan kru sama persis di layar semua pemain, dan tembakan dihitung terhadap armor rancangan itu.',
    'Jeda › "🔧 Bengkel tank": ubah tank di tengah sesi (sesi tetap berjalan), lalu "Kembali ke medan": tank baru muncul di tempat yang sama dan pemain lain langsung melihat perubahannya.',
    'Bengkel di tengah permainan juga bisa dipakai di Jelajah bebas & Latihan (main sendiri).',
  ] },
  { id: 68, title: 'Bengkel tank tahap 2: bentuk bebas, armor tambahan, posisi kru · suara kru gaya War Thunder', items: [
    'Tab "Bentuk bebas": lambung & turret jadi rangkaian penampang. Geser titik-titiknya, pindahkan/sisipkan/hapus penampang (maks. 16), dan atur tebal SETIAP pelat (ketuk sisi penampang). Bentuk cekung (sponson, turret berpinggang) boleh.',
    'Peluru dihitung terhadap segitiga pelat yang sebenarnya: sudut & tebal pelat yang kamu bentuk menentukan tembus atau memantul.',
    'Tab "Tambahan": ERA Kontakt-1 / Kontakt-5, armor slat, pelat applique depan, rantai cadangan di glacis, SMB komandan, pelontar asap.',
    'Tab "Kru": geser kursi tiap kru; kru ke-5 (operator radio + SMB lambung).',
    'Suara kru baru (81 kalimat, lewat interkom): komandan menyebut arah jam musuh ("Tank, two o\'clock!"), penembak "On the way!", pengisi "Up!", hasil tembakan, laporan kerusakan tiap modul, kru KO, kebakaran, amunisi habis. Kru yang KO diam.',
  ] },
  { id: 67, title: 'Bengkel tank: rakit kendaraan sendiri dari nol (sandbox)', items: [
    'Garasi → "🔧 Bengkel tank": rakit lambung dari pelat (panjang, lebar, tinggi, sudut glacis atas/bawah, belakang, samping, sponson), tebal tiap pelat, baja RHA atau komposit, rok samping.',
    'Penggerak: rantai, roda (4x4 s/d 12x12) atau half-track; jumlah & diameter roda, lebar rantai/ban, suspensi (pegas daun, VVSS, Christie, batang torsi, HVSS, hidropneumatik, koil).',
    'Mesin & transmisi nyata (Maybach HL230, V-2, Meteor, AVDS-1790, MTU MB 873, AGT1500, dll; ZF AK 7-200, OLVAR, X1100, HSWL 354, ...) dan batas kecepatan.',
    'Turret dilas, cor, atau kasemat; cincin, ukuran, sudut pelat, bustle. Meriam 37 mm s/d 130 mm (KwK 40, KwK 36/43, D-10T, L7, Rh-120, 2A46M, ...) dengan panjang laras, rem moncong, ekstraktor, autoloader.',
    'Bentuk armor menentukan tembus: peluru dihitung terhadap sudut pelat sebenarnya (tebal ÷ cos sudut, peluru bisa memantul). Massa dihitung dari luas & tebal pelat, jadi armor tebal memperlambat.',
    'Kendarai rancangan di Jelajah bebas & Latihan (centang di bengkel). Mabar dengan rancangan menyusul di tahap berikutnya.',
  ] },
  { id: 66, title: 'Rantai tidak lagi tembus aspal & beton', items: [
    'Suspensi kini menaruh dasar rantai (bukan pelek roda) di permukaan: sebelumnya roda dan rantai turun ~15 cm sehingga bagian bawah rantai masuk ke aspal dan beton.',
    'Saat tank miring ke samping, roda di sisi rendah tidak lagi menggantung atau tenggelam (posisi samping roda dulu terbaca 0).',
    'Tinggi jalan untuk fisika dibaca langsung dari segitiga aspal yang digambar (dulu grid 2 m yang lebih rendah di cekungan dan tepi jalan).',
    'Tank berdiri di atas pelat parkir beton (12 cm), tidak lagi masuk ke dalamnya; aspal tidak lagi tergambar menutupi rantai di GPU HP.',
  ] },
  { id: 65, title: 'Rak amunisi bertahap: makin banyak peluru, makin rawan', items: [
    'Seperti War Thunder: rak amunisi hanya bisa terkena bila berisi peluru, dan makin penuh rak makin besar sasarannya serta makin mudah meledak.',
    'Lambung kini punya 2 tahap: peluru 1–10 di rak dekat pengemudi, peluru 11–24 di rak tambahan di sisi lambung (dikosongkan lebih dulu saat dipindah ke bustle).',
    'Uji tembak APFSDS dari samping: muatan 20 peluru → 4% tank hancur, 46 peluru → 13%, 60 peluru penuh → 31% (dari 45°: 6%, 27%, 62%).',
    'Garasi › Modul & kru dan hit camera menampilkan rak sesuai isinya; Rak amunisi memberi peringatan bila rak tambahan terisi.',
  ] },
  { id: 64, title: 'Amunisi lebih banyak', items: [
    'Kapasitas amunisi tank naik dari 40 menjadi 60 peluru: rak bustle turret 36 (dari 30) dan rak lambung 24 (dari 10).',
    'Muatan yang sudah Anda atur di garasi otomatis ditambah sampai penuh dengan perbandingan jenis peluru yang sama; tetap bisa diatur ulang di Garasi › Rak amunisi.',
    'Ingat: peluru di lambung isinya lebih lama dan bisa meledakkan tank bila terkena.',
  ] },
  { id: 63, title: 'Hit camera tanpa lag', items: [
    'Game tidak lagi tersendat saat hit camera muncul pertama kali: shader-nya kini disiapkan saat pertempuran dimulai (sebelumnya membeku hampir 1 detik).',
    'Tank di hit camera digambar dengan satu material tembus pandang yang ringan, dan hanya tank target yang dirender, bukan seluruh peta: tiap frame hit camera sekitar 3x lebih cepat.',
  ] },
  { id: 62, title: 'Kru tank berupa karakter manusia realistis', items: [
    'Kru di hit camera dan x-ray garasi kini model tentara sungguhan (berhelm, rompi, sepatu bot) yang duduk di posisinya, bukan figur sederhana.',
    'Pose realistis: duduk, siku menekuk, kedua tangan menggenggam tuas kendali di depan perut, jari tertutup.',
    'Warna kru tetap menunjukkan kondisinya di hit camera (selamat, terluka, KO).',
  ] },
  { id: 61, title: 'Bangunan lebih beragam, desa dengan jalan tanah, spawn tetap, parkir rapi', items: [
    'Jenis bangunan baru: 6 rumah keluarga Eropa, rumah kota 2 lantai, rumah plester tua, gudang kayu, deretan garasi besi gaya Soviet, dan gedung bata (sekolah/klinik) di kota.',
    'Desa ditata ulang: jalan tanah dengan bekas roda dan rumput di tengah, rumah berjajar menghadap jalan desa dengan pekarangan berpagar dan gudang/garasi di belakangnya; jalan tanah juga menuju ladang dan ke jalan raya.',
    'Mode Pertempuran: titik spawn tidak acak lagi. Kedua tim muncul di pangkalan tetap di jalan masuk peta (timur/barat atau utara/selatan), menghadap medan, tidak pernah di tepi sungai, di lereng, atau di dalam bangunan.',
    'Mobil di parkiran tidak terbenam lagi ke aspal, dan rumput tidak tumbuh menembus parkiran atau lantai bangunan.',
  ] },
  { id: 60, title: 'Armor & kerusakan gaya War Thunder, kru di x-ray, desa lebih renggang', items: [
    'Peluru yang tembus kini jauh lebih mematikan seperti di War Thunder: peluru inti (APFSDS) atau jet HEAT menghancurkan setiap kru dan modul yang dilaluinya, dan semburan serpihan di dalam tank lebih lebar dan lebih kuat.',
    'Armor depan turret diturunkan ke nilai yang lebih realistis (±600 mm untuk peluru kinetik), jadi turret bisa ditembus dari depan dengan APFSDS pada jarak dekat.',
    'Amunisi lambung yang terkena langsung oleh peluru inti biasanya meledak.',
    'Garasi › Interior (x-ray) dan Modul & kru: kru tampil sebagai figur orang duduk di posnya, sama seperti di hit camera.',
    'Rumah di desa dibuat lebih renggang (minimal 38 m antar rumah, dengan halaman berpagar).',
  ] },
  { id: 59, title: 'Bangunan realistis, jembatan rangka baja & hit camera ricochet', items: [
    'Semua bangunan diganti model yang lebih realistis (blok panel 9 lantai, apartemen 16 lantai, rumah eropa, gudang, tangki BBM, garasi Quonset, cerobong, menara air, kontainer) dengan tekstur foto.',
    'Bangunan dan jembatan tidak bisa hancur lagi, supaya game lebih ringan. Pagar, rambu jalan, lampu jalan, mobil dan pos karung pasir masih bisa dirusak; pohon tetap bisa tumbang.',
    'Jembatan baru: jembatan rangka baja dengan pilar batu.',
    'Hit camera tidak muncul lagi saat meleset; sekarang muncul saat peluru memantul (ricochet), lengkap dengan garis pantulan kuning.',
  ] },
  { id: 58, title: 'Hit camera: tembakan meleset & figur kru', items: [
    'Hit camera kini juga muncul saat peluru meleset: tank musuh yang dibidik tampil dengan lintasan peluru yang lewat, jaraknya dari tank, dan arah kesalahannya (terlalu tinggi/rendah, ke kiri/kanan, atau jatuh terlalu pendek beserta jaraknya). Kamera dilihat dari samping supaya lintasannya jelas.',
    'Kru di dalam tank digambar sebagai figur orang duduk (biru = sehat, kuning = luka, merah = KO), menggantikan kotak polos.',
    'Angka penetrasi negatif tidak lagi ditampilkan.',
  ] },
  { id: 57, title: 'HUD gaya War Thunder mobile & hit camera', items: [
    'Hit camera di kanan atas: setiap peluru Anda mengenai tank, tampil x-ray tank target dengan lintasan peluru, serpihan (kalau tembus), dan modul/kru berwarna sesuai kondisi (abu = utuh, kuning = rusak, merah = hancur), plus hasil (TEMBUS / TIDAK TEMBUS / RICOCHET), tebal armor vs penetrasi, dan modul yang kena.',
    'Tata letak HUD baru: peta kiri atas, tombol KAMERA & MESIN di kolom kiri, kill feed di kiri tengah, kecepatan + ikon modul rusak di samping joystick, model kerusakan tank di bawah, amunisi di tengah bawah, pemadam/repair di kanan bawah.',
    'Hit camera, kill feed dan bar pemadam/repair bisa dipindah atau disembunyikan lewat HUD Kustom.',
  ] },
  { id: 56, title: 'Tank bisa menyeberang air, tidak melayang & jembatan lebih kuat', items: [
    'Tank bisa masuk dan menyeberang air dalam (sungai) selama 45 detik. Sisa waktunya tampil di HUD ("AIR"), dengan peringatan di 30, 15 dan 5 detik. Kalau habis, mesin kebanjiran dan mati. Waktunya pulih pelan-pelan di darat.',
    'Perbaikan tank melayang: gundukan tanah ±1,6 m di persimpangan jalan dihapus (dulu tank terlempar ke udara saat melaju di sana), dan tank berhenti di tepi peta, tidak lagi melaju keluar lalu mengambang.',
    'Track menapak di titik tertinggi selebar track, jadi tepi jalan atau trotoar tidak lagi menembus separuh track.',
    'Dek jembatan 3× lebih kuat: peluru nyasar tidak langsung membuat lubang yang membuat tank terperosok.',
  ] },
  { id: 55, title: 'Perbaikan: trotoar jembatan tembus ke track', items: [
    'Di jembatan, tank menapak di atas aspal dan trotoar yang terlihat, termasuk di pelat pendekat yang landai. Trotoar tidak lagi menembus track dan roda.',
  ] },
  { id: 54, title: 'Perbaikan: jalan tembus ke roda tank', items: [
    'Tank, kendaraan dan puing kini menapak di permukaan aspal yang terlihat, bukan di tanah di bawahnya. Aspal tidak lagi menembus roda dan track.',
  ] },
  { id: 53, title: 'Panel armor lepas tersinkron di co-op', items: [
    'Di co-op, panel armor yang lepas kini terlihat oleh semua pemain di titik yang sama, termasuk pemain yang baru bergabung.',
    'Bagian yang armornya sudah lepas juga lemah di layar pemain lain, bukan hanya di pemain yang menembak.',
  ] },
  { id: 52, title: 'Hanya model tank baru', items: [
    'Semua tank (pemain, musuh, garasi, menu) memakai model M1 Abrams baru. Model lama dihapus, jadi APK ±10 MB lebih kecil dan game lebih cepat dimuat.',
    'Pilihan "Model tank" di garasi dihapus. Kalau sebelumnya memilih model lama, otomatis diganti model baru.',
  ] },
  { id: 51, title: 'Panel armor bisa lepas & track bekas hilang saat diperbaiki', items: [
    'Armor utama (depan & sisi turret, glacis, lambung, bustle) kini tersusun dari panel ±0,9 m. Panel yang kena 2–3 tembakan terlepas satu per satu dan terlempar ke tanah.',
    'Di tempat panel yang sudah lepas hanya tersisa pelat dasar (±20 % tebal armor): tembakan berikutnya di titik itu jauh lebih mudah tembus. Panel lain di sebelahnya tetap utuh.',
    'Saat track diperbaiki (repair kit atau perbaikan darurat), track baru langsung terpasang dan track putus yang tergeletak di tanah ikut hilang.',
  ] },
  { id: 50, title: 'Jembatan lebar, jalan gunung, gun depression & HUD ringkas', items: [
    'Jembatan baru selebar 19,5 m: jalur 14 m seperti jalan utama, trotoar, kerb, pagar besi, gelagar beton dan pilar. Tetap bisa dihancurkan.',
    'Sambungan jalan ke jembatan kini mulus: pelat pendekat 10 m dengan aspal, marka dan trotoar yang landai.',
    'Jalan ke tepi peta tidak lagi menembus naik gunung: jalannya melewati lembah atau celah.',
    'Rantai dan roda jalan menapak di medan kasar dan punggung bukit; roda bisa turun lebih jauh dan tanah mengikuti yang terlihat di grafik Rendah.',
    'Bangunan dan kendaraan tidak lagi ditempatkan di sungai atau di tepi air.',
    'Kamera bisa menunduk sampai hampir tegak ke bawah. Gun depression sampai -15°, otomatis dibatasi bodi tank (lebih dangkal ke belakang di atas dek mesin).',
    'HUD bawah (amunisi, item, kecepatan) dibuat lebih kecil dan transparan supaya tidak menghalangi pandangan.',
  ] },
  { id: 49, title: 'Torsi lebih besar & rem lewat analog', items: [
    'Torsi turbin dinaikkan ±40 %: 0–32 km/j kini ±4,6 detik (dulu ±6,4).',
    'Tombol REM dihapus: tarik analog ke arah berlawanan untuk mengerem; makin jauh ditarik makin pakem. Tahan terus dan tank otomatis mundur.',
    'Di transmisi manual, analog berlawanan arah gigi juga mengerem (bukan menambah gas).',
  ] },
  { id: 48, title: 'Jalan berkelok, rambu tikungan & truk realistis', items: [
    'Jalan ke desa, pangkalan, kawasan industri dan jalan timur kini berkelok seperti jalan asli.',
    'Rambu tikungan kiri/kanan dipasang ±45 m sebelum setiap tikungan, di kedua arah.',
    'Truk militer di pangkalan diganti model realistis bertekstur (gaya M35 dan KrAZ 6x6, dengan terpal, bak kayu, ban bertapak).',
  ] },
  { id: 47, title: 'Perbaikan: rumah di tengah jalan', items: [
    'Rumah dan gedung yang dulu berdiri di atas jalan diagonal (kota, kawasan industri, pangkalan) dipindah ke tepi jalan.',
  ] },
  { id: 46, title: 'Bekas track, parkiran & kendaraan militer', items: [
    'Tank meninggalkan bekas rantai di tanah (pola grouser), rumput yang dilindas ikut rebah; di aspal hanya noda tipis. Bekas memudar setelah ±4 menit.',
    'Parkiran pinggir jalan di kota: petak 2,6 × 5,5 m bergaris putih, sebagian besar terisi mobil.',
    'Area parkir kendaraan militer di pangkalan: truk logistik 6x6 (bak terpal dan tangki BBM) serta jip militer. Semuanya bisa dihancurkan.',
  ] },
  { id: 45, title: 'Lampu jalan & rambu lalu lintas', items: [
    'Lampu jalan di sepanjang jalan, menyala saat senja dan malam dengan cahaya di aspal.',
    'Rambu lalu lintas: STOP, persimpangan, batas kecepatan, petunjuk arah, dan larangan parkir.',
    'Lampu dan rambu bisa ditabrak tank atau ditembak sampai roboh.',
  ] },
  { id: 44, title: 'Jalan, suara & AI', items: [
    'Jalan kini realistis: aspal dengan marka putih, garis tengah, bahu kerikil, retakan dan tambalan.',
    'Tombol LASER dihapus: jarak ke titik bidikan kini diukur otomatis dan meriam langsung menyesuaikan.',
    'Suara ledakan baru saat tank hancur (rekaman nyata), dengan ledakan amunisi susulan.',
    'Suara putaran turret diganti rekaman hidraulik yang lebih halus dan jauh lebih pelan.',
    'Suara kru lebih jelas: lebih keras, lebih jernih, dan suara lain mengecil saat kru bicara.',
    'AI tidak terlalu jago lagi: tembakan pertama tidak selalu tepat, dan rak amunisi tidak gampang meledak sekali kena.',
  ] },
  { id: 43, title: 'Musik perang baru', items: [
    'BGM pertempuran kini 4 lagu orkestra perang yang diputar bergantian secara acak.',
    'Menu dan garasi mendapat lagu tambahan bertema perang.',
  ] },
  { id: 42, title: 'Langit, awan, sunflare & pohon baru', items: [
    'Langit kini biru realistis dengan awan yang bergerak. Awan berwarna kemerahan saat pagi/sore dan kelabu saat mendung.',
    'Ada sunflare (silau lensa) yang mengikuti arah matahari. Hilang bila matahari tertutup bukit, gedung, atau pohon.',
    'Pohon diganti model low-poly berwarna alami, tetap bisa tumbang.',
    'Roda jalan tank kini berukuran asli (±64 cm) dan halus: roda kembar, ban karet, hub dan baut.',
  ] },
  { id: 41, title: 'Pintu & jendela tidak melayang', items: [
    'Pintu, kaca, dan bingkai jendela kini ikut hancur bila tembok di sekelilingnya hancur, tidak lagi tertinggal melayang.',
  ] },
  { id: 40, title: 'Logo baru', items: [
    'Ikon aplikasi dan logo di layar pembuka & menu diganti dengan logo baru Steel Front, lengkap dengan bendera Merah Putih.',
    'Tulisan "Simulator tempur tank M1 Abrams" di layar pembuka dihapus.',
  ] },
  { id: 39, title: 'Mobil low-poly realistis', items: [
    'Mobil diganti 12 model low-poly yang rapi dengan proporsi mobil asli (hatchback, coupe, wagon, minivan).',
    'Model mobil sebelumnya yang bentuknya rusak sudah tidak dipakai. Bangkai mobil kini hangus dan kacanya pecah.',
  ] },
  { id: 38, title: 'Perbaikan pemasangan APK', items: [
    'APK tidak lagi dibangun sebagai versi debug, agar pemindai keamanan HP (misalnya Xiaomi) tidak menampilkan "Aplikasi tidak terinstal".',
  ] },
  { id: 37, title: 'Tank musuh model baru', items: [
    'Semua tank musuh AI sekarang memakai model tank yang baru.',
  ] },
  { id: 36, title: 'Fisika ala War Thunder', items: [
    'Penetrasi APFSDS turun mengikuti kecepatan peluru di jarak jauh (720 mm dekat, ±650 mm di 2 km). HEAT tetap sama di semua jarak.',
    'Ricochet sekarang berupa peluang sesuai sudut, seperti War Thunder.',
    'Tembakan sambil melaju atau sambil memutar turret sedikit lebih menyebar.',
    'Lepas gas: tank meluncur pelan-pelan, tidak berhenti mendadak.',
    'Belok tajam di kecepatan tinggi: tank selip dan bergeser ke samping.',
    'Tabrakan antar tank memakai massa dan momentum, jadi tank bisa ditabrak dan didorong.',
  ] },
  { id: 35, title: 'Rumah ambruk bertahap', items: [
    'Pecahan tembok tidak lagi melayang di udara dan tidak terlempar terlalu jauh.',
    'Bila tembok lantai dasar sudah banyak yang hancur, rumah melorot lalu ambruk perlahan. Makin sedikit sisa tembok, makin cepat ambruknya.',
    'Rumah yang baru sedikit berlubang tetap berdiri.',
  ] },
  { id: 34, title: 'Mobil realistis', items: [
    'Mobil kotak diganti 7 model mobil realistis (sedan, sedan mewah, taksi, SUV, city car, mobil sport) bertekstur nyata.',
    'Detail penuh dari dekat, versi ringan dari jauh agar tetap lancar di HP. Mobil yang meledak jadi bangkai hangus.',
  ] },
  { id: 33, title: 'Rak amunisi, toko perlengkapan, celah armor', items: [
    'Rak amunisi seperti M1A1: bustle turret (30, cepat) dan lambung (10, lambat & berbahaya bila terkena). Atur isinya di Garasi › Rak amunisi. Saat diam, pengisi memindah peluru dari lambung ke bustle.',
    'Bustle terkena: panel blow-off menyelamatkan kru, tapi semua peluru bustle hilang. Tombol peluru menampilkan "·n" = sisa di lambung.',
    'Toko baru: beli kit perbaikan, pemadam, P3K (pulihkan kru), Halon cadangan, sabuk MG dengan kredit dari pertempuran.',
    'Tembakan dari belakang lebih mudah tembus dan lebih mematikan. Celah armor baru: pelat depan bawah, turret ring, samping mantlet, palka pengemudi, kisi mesin.',
  ] },
  { id: 32, title: 'Runtuh lebih realistis, menara tumbang, suspensi', items: [
    'Bangunan pecah per lantai: dinding terbelah, bongkahan jatuh lalu hancur di tanah. Saat ambruk, lantai runtuh berurutan dengan debu tebal dan meninggalkan gundukan puing yang bisa dilewati tank.',
    'Menara air & cerobong: tembak bagian bawahnya, seluruh bagian atas tumbang ke arah yang patah dan hancur saat menghantam tanah.',
    'Suspensi torsion bar per roda: lambung mengayun di gundukan, mendongak saat menggas, menukik saat mengerem, miring saat belok; roda bergerak naik-turun sendiri-sendiri.',
  ] },
  { id: 31, title: 'Bangunan baru yang bisa hancur', items: [
    'Tabung BBM polos di kawasan industri diganti bangunan model asli (CC0): tangki BBM besar, menara air, cerobong.',
    'Bangunan baru di industri, pangkalan dan pinggir kota: pabrik, kantor, gudang besar, kontainer (12+ jenis).',
    'Semua bisa dihancurkan bertahap: bongkahan lepas dan jatuh saat kena peluru/ledakan, lalu runtuh jadi puing berdebu. Tangki BBM meledak dan terbakar.',
    'Lingkaran status kerusakan: turret selalu menghadap ke atas, badan tank yang berputar.',
  ] },
  { id: 30, title: 'MG bisa merusak track', items: [
    'Daya tembus MG coax dinaikkan (peluru AP 7,62 mm, ±14 mm).',
    'Tembakan MG ke track yang terbuka (depan, belakang, bagian bawah) merusak track sedikit demi sedikit; ±70 peluru memutus track. Pelindung samping dan armor tetap menahan MG.',
  ] },
  { id: 29, title: 'Kamuflase lebih realistis & berpengaruh ke AI', items: [
    'Warna palet mengikuti cat tank sungguhan dan tidak lagi gelap; cat tampil apa adanya dengan bintik halus dan sedikit pudar di bagian atas. Lampu garasi juga diperbaiki.',
    'Garasi menampilkan kecocokan cat dengan tiap medan (rumput/hutan, pasir, kota, batu, lumpur, aspal).',
    'Cat yang cocok dengan medan di sekitar tank membuat AI melihat Anda lebih lambat dan dari jarak lebih dekat, selama Anda diam dan tidak menembak.',
  ] },
  { id: 28, title: 'Reload di sight, laras stabil, bullet drop', items: [
    'Info isi ulang di mode aim pindah ke dekat reticle (kiri, di bawah garis horizontal): jenis peluru + hitung mundur detik + garis tipis; "SIAP" saat siap tembak. Jarak pindah ke kanan. Tidak lagi menumpuk dengan tombol peluru.',
    'Perbaikan: laras tidak lagi bergetar saat tank berjalan; stabilizer menahan laras terhadap getaran lambung (tanpa stabilizer laras tetap ikut bergetar).',
    'Bullet drop: peluru jatuh sesuai jarak. Komputer tembak hanya mengkompensasi setelah LASER; tanpa laser dipakai battlesight (APFSDS 1200 m, lainnya 800 m). Sasaran jauh: bidik di atasnya atau pakai LASER.',
  ] },
  { id: 27, title: 'Suara berhenti di latar belakang', items: [
    'Saat aplikasi ditinggal (tombol home, pindah aplikasi, layar mati) semua suara berhenti: mesin, efek, BGM dan musik Anda.',
    'Pertempuran otomatis di-pause; suara kembali saat Anda melanjutkan. Di menu, musik langsung lanjut saat kembali.',
  ] },
  { id: 26, title: 'Reticle pas dengan peluru', items: [
    'Perbaikan: di mode aim peluru jatuh di bawah reticle pada jarak dekat (teropong ±0,6 m di atas laras). Sekarang komputer tembak mengarahkan laras tepat ke titik di tengah reticle, dengan jarak diukur otomatis dari apa yang dibidik (RNG AUTO) atau dari laser.',
    'Perbaikan: kamera tidak lagi bergeser ke atas saat masuk mode aim; teropong langsung melihat titik yang sama dengan reticle kamera luar.',
  ] },
  { id: 25, title: 'Pesan lebih simpel, suara kerusakan realistis', items: [
    'Pesan di tengah layar dibuat kecil dan tipis, pindah ke bawah info target, dan teksnya dipersingkat.',
    'Saat tank Anda rusak: bunyi bip diganti dentuman baja berat dari dalam lambung + serpihan berderak (rekaman nyata CC0).',
  ] },
  { id: 24, title: 'Bulatan laras & MG, suara kru', items: [
    'Perbaikan: bulatan arah laras kadang tidak terlihat (saat jarak pandang di bawah 1000 m) — sekarang selalu tampil.',
    'Penanda baru untuk senapan mesin coax (silang kuning dalam lingkaran kecil): menunjukkan titik jatuh peluru MG sesuai jarak sasaran di depan laras; merah saat MG kepanasan.',
    'Suara kru lewat intercom: musuh terlihat, tembakan tembus, musuh hancur, kita terkena, isi ulang, konfirmasi perintah. Atur di Pengaturan › Audio › Suara kru.',
  ] },
  { id: 23, title: 'Suara putaran turret baru', items: [
    'Suara turret berputar diganti rekaman motor listrik penggerak turret (CC0): pitch naik saat motor mulai berputar, mengikuti kecepatan putar turret dan elevasi laras.',
    'Saat turret berhenti setelah berputar, terdengar suara motor melambat sampai diam.',
  ] },
  { id: 22, title: 'Model tank M1 Abrams baru', items: [
    'Model M1 Abrams baru (dari file Anda) kini dipakai untuk tank Anda; model lama tetap bisa dipilih di Garasi › Model tank. Tank musuh AI memakai model lama.',
    'Semua efek destruktif berlaku di model baru: rantai putus dan terurai di tanah, roda copot, 9 panel rok samping per sisi lepas/hancur, turret terlempar, laras bengkok, lubang turret ring.',
    'Rantai model baru tersusun dari 87 mata rantai per sisi yang benar-benar bergerak mengikuti kecepatan track; bagian bawah ikut naik-turun dengan suspensi.',
    'Armor dan modul (kru, amunisi, mesin) disesuaikan dengan bentuk model baru; garasi x-ray armor/modul juga ikut model yang dipilih. Semak kamuflase disimpan terpisah per model.',
  ] },
  { id: 21, title: 'Armor depan lebih realistis', items: [
    'Rok samping depan kini memanjang sampai ke pelindung lumpur dengan tepi bawah miring, menutup roda idler depan seperti tank asli (ikut lepas bila panel depan hancur).',
    'Potongan track yang melingkar di roda depan/belakang tidak lagi ikut panel rok, jadi ikut putus bersama track.',
  ] },
  { id: 20, title: 'Cat kamuflase', items: [
    'Garasi › Cat kamuflase: pilih pola (polos, bercak/woodland, digital, garis, serpihan) dan palet (Woodland NATO, Gurun, Urban, Musim dingin, Hutan tropis, Pasir & hijau), atau pilih 3 warna sendiri dan atur ukuran pola.',
    'Cat ikut melapisi roda jalan dan roda idler/sprocket (rantai tetap warna logam).',
    'Semak kamuflase lebih rimbun: ditambah gumpalan daun kecil di sekitar inti semak.',
  ] },
  { id: 19, title: 'Indikator status tank', items: [
    'Lingkaran status tank ala War Thunder di bawah peta mini: tank dilihat dari atas, turret ikut berputar sesuai arah sebenarnya, dan arah kamera ditandai.',
    'Kru dan modul (mesin, transmisi, BBM, amunisi, sungsang, optik, track, laras) diwarnai sesuai kerusakan: hijau baik, kuning rusak, merah hancur; kru yang tewas diberi tanda silang.',
    'Tulisan STAB merah bila stabilizer mati; peringatan API saat terbakar. Bisa dipindah/diubah ukuran lewat HUD Kustom.',
  ] },
  { id: 18, title: 'Semak kamuflase lebih realistis', items: [
    'Bentuk semak diganti: gumpalan daun di tengah dengan 16–20 dahan potongan yang menjulur ke segala arah dan melengkung ke bawah, seperti dahan asli yang diletakkan di atas tank.',
    'Tekstur dari foto asli ranting cemara dan daun (CC0, ambientCG).',
  ] },
  { id: 17, title: 'Semak kamuflase', items: [
    'Garasi › Semak kamuflase: pasang semak di mana saja pada badan atau turret tank (ketuk untuk memasang, seret untuk memindah), atur ukuran, putaran dan bentuk; maksimal 24 semak.',
    'Semak membuat AI lebih sulit melihat tank Anda; sisi yang tertutup semak dan menghadap AI tidak terlihat sama sekali selama tank diam dan tidak menembak.',
    'AI tidak tahu posisi Anda saat tersembunyi: ia mencari di sekitar tebakan kasar atau tempat terakhir melihat Anda. Menembak membuka posisi Anda selama ±6 detik.',
  ] },
  { id: 16, title: 'Kompas arah mata angin', items: [
    'Kompas gaya game FPS di bagian atas layar: U, TL, T, TG, S, BD, B, BL dan derajat bergeser mengikuti arah kamera, dengan angka arah saat ini di tengah.',
    'Tanda hijau kecil di kompas menunjukkan arah laras meriam.',
    'Kompas bisa dipindah, diubah ukuran atau disembunyikan lewat HUD Kustom.',
  ] },
  { id: 15, title: 'Suara senapan mesin baru', items: [
    'Suara senapan mesin diganti rekaman asli satu tembakan M240 (senapan mesin koaksial tank Abrams), diputar sekali per peluru.',
    'Suara langsung berhenti saat senapan mesin berhenti ditembakkan (sebelumnya sisa rentetan masih terdengar ±1,5 detik).',
  ] },
  { id: 14, title: 'Keterangan hit lebih simpel', items: [
    'Keterangan saat mengenai musuh kini singkat dan kecil, misalnya "Tembus · Mesin, Transmisi" atau "Ricochet".',
    'Posisinya dipindah ke atas layar (di bawah judul misi), jadi tidak menghalangi pandangan dan bidikan.',
    'Tembakan yang meleset (kena tanah/bangunan) tidak lagi ditampilkan.',
  ] },
  { id: 13, title: 'Perbaikan dek depan hull', items: [
    'Bagian hull di depan turret (pelat dek depan, palka dan periskop pengemudi) tidak lagi ikut berputar bersama turret.',
  ] },
  { id: 12, title: 'Catatan update otomatis', items: [
    'Setelah update terpasang, game otomatis menampilkan daftar perubahan yang belum pernah Anda lihat.',
    'Riwayat semua update bisa dibuka kapan saja lewat tombol "Catatan update" di menu utama.',
    'Pemberitahuan update di menu kini juga menampilkan isi update sebelum diunduh.',
  ] },
  { id: 11, title: 'BGM, pengaturan rapi, track lepas total', items: [
    'Musik latar: mars militer di menu/garasi dan musik orkestra perang saat bertempur (bisa dimatikan di Pengaturan › Audio).',
    'Baris pengaturan dirapikan: label tidak terjepit, pilihan sejajar; tombol gamepad Repair kit punya tombol bawaan.',
    'Turret tidak lagi bergetar saat laras ditekan ke bawah sampai mentok.',
    'Atap lambung dan kisi-kisi dek mesin tidak lagi ikut berputar bersama turret.',
    'Saat track putus, seluruh rantai benar-benar lepas, termasuk bagian di sekitar sprocket dan idler.',
  ] },
  { id: 10, title: 'Suara mesin & track asli', items: [
    'Suara mesin dari rekaman tank Leopard 2A4 sungguhan (idle dan saat berjalan, berganti halus sesuai RPM).',
    'Suara derak rantai track dari rekaman asli, kecepatannya mengikuti laju tank.',
  ] },
  { id: 9, title: 'Fender, roda copot, turret ring', items: [
    'Fender atas di atas track bisa terlepas atau hancur saat tertembak; sisi lambung tetap tertutup.',
    'Roda jalan, sprocket dan idler bisa copot bila hancur, lalu menggelinding di tanah.',
    'Roda berputar tanpa goyang.',
    'Lubang turret ring terlihat setelah turret terlempar.',
  ] },
  { id: 8, title: 'Akun & update di dalam aplikasi', items: [
    'Masuk dengan Google atau email; progres tersimpan di cloud.',
    'Update APK langsung dari menu game, progres tidak hilang.',
    'Halaman unduhan publik.',
  ] },
  { id: 7, title: 'Track putus sepenuhnya & tekstur foto', items: [
    'Track putus dan terurai di tanah di belakang tank.',
    'Skirt samping lepas per kotak.',
    'Bekas tembakan menempel mengikuti bentuk tank; tekstur foto CC0.',
  ] },
  { id: 6, title: 'Culling & debug', items: [
    'Objek di luar layar tidak digambar (FPS lebih tinggi).',
    'Mode debug culling 3D dan peta 2D di Pengaturan › Grafis.',
  ] },
  { id: 5, title: 'Sight penembak & SFX nyata', items: [
    'Sight penembak dengan vignette halus dan reticle gaya MBT.',
    'SFX hantaman, ricochet, ledakan, isi ulang dari rekaman nyata.',
    'Lingkaran posisi laras di mode aim; asap laras tipis saat membidik.',
  ] },
  { id: 4, title: 'Kerusakan & recoil', items: [
    'Skirt dan track bisa lepas, recoil dan asap meriam realistis.',
    'X-ray armor berbentuk tank, repair kit, suara mesin & turret Anda.',
    'Suspensi roda dan track yang melentur.',
  ] },
  { id: 3, title: 'Multiplayer & partikel', items: [
    'Co-op 2–10 pemain dan PvP tim hingga 20 pemain.',
    'Pengaturan partikel bangunan untuk HP low end.',
  ] },
  { id: 2, title: 'HUD minimalis & grafis realistis', items: [
    'HUD minimalis + HUD Kustom, grafis realistis, drivetrain torsi.',
    'Suara track prosedural, co-op LAN.',
  ] },
  { id: 1, title: 'Rilis pertama', items: ['Steel Front versi Android pertama.'] },
];

// entries newer than the last one the player saw; a player who never saw any gets the two newest entries
export function unseen(lastSeen) {
  if (!(lastSeen > 0)) return CHANGES.slice(0, 2);
  return CHANGES.filter(c => c.id > lastSeen);
}
