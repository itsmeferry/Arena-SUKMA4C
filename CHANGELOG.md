# Changelog · Arena SUKMA4

Seluruh catatan pembaruan, perbaikan bug, dan penambahan fitur pada aplikasi **Arena SUKMA4 · Petualangan Kisi-Kisi Kelas 4 SD/MI** dicatat secara kronologis pada dokumen ini.

---

## [v.0.5.0-Release] — 2026-11-28

### Added
- **Event Spesial Hari Minggu — Minggu Berkah Koin & Diskon Level (`/event-minggu`)**:
  - **Jendela Waktu Otomatis (`06:00 – 17:00 WIB`)**: Event berlangsung khusus setiap hari Minggu pukul **06:00 hingga 17:00 WIB** (`Asia/Jakarta`). Di luar jam tersebut, gerbang kuis di UI maupun endpoint `POST /api/results` otomatis terkunci (`HTTP 403`) disertai penghitung waktu mundur (*live countdown WIB*).
  - **Arena 5 Pos (Maks. 60 Soal Acak Mapel Hari Sebelumnya)**: Mengacak soal objektif secara merata dari seluruh mata pelajaran hari-hari ujian sebelumnya yang sudah terbuka (`Matematika, Akidah Akhlak, Bahasa Indonesia, SKI, Pendidikan Pancasila, Al-Qur'an Hadis`), dibagi menjadi `Pos 1` hingga `Pos 4` dan `Pos 5 Bos Akhir` tanpa mode `Paket Komplit`.
  - **Panen Koin Melimpah Maks. 5.000 Koin / Anak (0 XP)**: Nilai hadiah koin per jawaban benar, kombo, dan penyelesaian Pos jauh lebih tinggi namun dibatasi maksimal **5.000 koin per anak per hari Minggu** dengan `0 XP` agar sistem Level dan peringkat kelas reguler tetap adil.
  - **Diskon Toko Avatar Berdasarkan Level (`CoinShopModal` + `/api/students/:id/shop/buy`)**: Selama Event Minggu `06:00 – 17:00 WIB`, siswa memperoleh potongan harga otomatis di Toko Avatar sesuai level masing-masing:
    - **Level 1–4**: Diskon **10%**
    - **Level 5–8**: Diskon **25%**
    - **Level 9–10+**: Diskon **50%**
  - **Banner Utama Arena Minggu (`SundayEventBanner`)**: Banner interaktif tepat di bawah profil siswa pada halaman utama, menampilkan jam & hitung mundur WIB langsung, progres kuota `5.000 Koin`, badge sumber mapel acak, serta kartu tier diskon level yang sedang aktif.

### Changed
- **Pembaruan Data Siswa & Rapor Terbaru (`2026-11-28`)**:
  - Menyinkronkan cadangan terbaru (`backup-kisi4-2026-11-28.json` dan `rapor-belajar-kelas4-2026-11-28.csv`) berisi pembaruan 15 profil siswa dan 222+ riwayat pengerjaan kuis beserta normalisasi XP adil dan `shopDiscountSaved`.
- **Pembaruan Aturan Keamanan Firestore (`firestore.rules` & `firebase-blueprint.json`)**:
  - Menambahkan validasi opsional `shopDiscountSaved`, dukungan `pos-4`, serta alasan batas koin `event_cap_5000`.

---

## [v.0.4.0-Release] — 2026-11-27

### Added
- **Pembuat Laporan & Rapor PDF Siswa di ParentHub (`ParentStudentReportModal`)**:
  - Pratinjau laporan belajar siswa siap cetak ukuran **A4 Portrait** langsung dari toolbar Portal Pantau maupun tombol cepat di setiap kartu profil siswa.
  - Filter laporan berdasarkan **Siswa** (*Semua Anak* atau profil anak tertentu), **Mata Pelajaran**, dan saklar bagian laporan (Rekap Mapel, Diagnosa Topik, Riwayat Lengkap Quiz).
  - **Grafik Tren Performa Kronologis (SVG Print-Safe)**: Menampilkan perjalanan nilai 24 sesi terakhir beserta garis batas target KKM, penanda skor di atas/bawah KKM, dan grafik batang nilai terbaik per mapel yang tetap tajam saat dicetak atau disimpan sebagai PDF.
  - **Tabel Rekap per Mapel & Riwayat Lengkap Tanpa Terpotong**: Menampilkan seluruh sesi quiz secara utuh saat dicetak (bebas dari scrollbar `max-h`) lengkap dengan kolom tanggal, mode/pos, benar/total, nilai, XP adil, durasi, serta kolom tanda tangan orang tua/wali.
  - **Ekspor Ganda**: Tombol **Cetak / Simpan PDF** (`window.print()` dengan stylesheet `@media print` putih-bersih meskipun mode gelap aktif) dan **Unduh Rapor (.html)** mandiri untuk dibuka atau dikonversi ke PDF dari perangkat apa pun.
- **Integrasi Push GitHub Aman via Secret Token**:
  - Penambahan `scripts/push-github.mjs` dan skrip `npm run push:github` menggunakan `GITHUB_TOKEN` dari environment/Secrets tanpa pernah menyimpan kredensial ke `.git/config` atau riwayat commit.
- **Dokumentasi Lengkap**: Penyusunan `README.md` lengkap beserta tangkapan layar aplikasi aktual dan `CHANGELOG.md` sejak versi awal.

### Changed
- **Pembaruan Keseluruhan Ikon Launcher (Android + PWA + Web)**:
  - Mengganti seluruh aset ikon dengan paket ikon resmi Arena SUKMA4: Master Icon `1024×1024`, Android Adaptive Foreground PNG (`drawable-nodpi/ic_launcher_foreground.png`), `colors.xml` (`#F2EDFF`), Adaptive & Round XML (`mipmap-anydpi-v26`), serta Legacy PNG `mdpi` hingga `xxxhdpi` di `app/src/main/res/`.
  - Memperbarui ikon web dan PWA (`favicon.ico` multi-ukuran 16/32/48, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png` 180×180, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, dan `launcher-master-1024.png`).
  - Memperbarui versi cache Service Worker (`arena-sukma4-shell-v3`) dan warna latar manifest PWA menjadi `#F2EDFF`.

---

## [v.0.3.0-Release] — 2026-11-27

### Added
- **Hierarki Rarity & Skala PET/Aksesoris Punggung**:
  - **Langka (`rare` — 100%)**: Efek partikel penuh, mengambil alih tema kartu/leaderboard, tema Live Activity Card, dan peningkatan latar panggung otomatis.
  - **Eksklusif (`exclusive` — 55%)**: Efek partikel dan skala menengah-besar tanpa mengambil alih latar kartu/ticker.
  - **Spesial (`special` — 32%)**: Efek dan skala ringkas yang terbedakan jelas dari kategori di atasnya.
  - Model PET berkaki empat (*Unta, Rusa Jawa, Cheetah, Rubah, Bunglon*) kini diposisikan menapak di lantai panggung dengan animasi jalan memantul alami, serta peningkatan proporsi Sayap, Jubah, Tas Ransel, dan Gitar.
- **Joget Langka VIP Podium (`emote_viral_hop`)**: Menghadirkan efek sorot panggung mewah, cincin prismatik emas berputar, halo juara, dan lencana VIP pada Podium Top 3.
- **Emblem SUKMA Official**: Menampilkan lencana logo SUKMA secara otomatis di bingkai profil, kartu arena, dan nameplate podium saat siswa mengenakan item bertema SUKMA.
- **Jarak Podium Top 3 Lebih Lega & Live Activity Card Ringkas**: Jarak antar-pedestal juara 1, 2, dan 3 diperlebar, dan ticker aktivitas kini hadir sebagai kartu sudut kanan atas yang ringkas dengan avatar snapshot.

### Fixed
- **Penghapusan Siswa Permanen (Anti-Zombi)**: Implementasi tombstone di server (`data/deleted-students.json`), penghapusan batch di Firestore, dan pembersihan passport kadaluarsa (`HTTP 410`) agar siswa yang dihapus tidak muncul kembali saat refresh.
- **Normalisasi XP, Koin & Peringkat Adil**:
  - Menghapus celah `improvementDelta` yang membuat pemain mengulang bisa melompati peringkat.
  - Menegakkan aturan **XP 1× per Mapel** (baik online maupun offline di `QuizSession.tsx`).
  - Mencegah *double coin farming* antara mode `Paket Komplit` dan `Pos 1–4` pada mapel yang sama, serta menormalisasi data riwayat siswa dari CSV/backup terbaru.
- **Optimasi Performa Global iPad & Mobile**:
  - Menjeda loop `requestAnimationFrame` Three.js saat canvas di luar viewport atau tab tidak aktif (`document.hidden`).
  - Membatasi DPR perangkat sentuh, mengganti alokasi `RoomEnvironment` per-kanvas dengan tekstur refleksi bersama yang di-cache, serta memakai antrean FIFO 1-per-frame untuk pembuatan snapshot avatar.
- **Auto-Save + Tombol Sinkron Manual Tunggal**: Menyimpan progres otomatis ke server/cloud dan menyederhanakan aksi paksa menjadi satu tombol `Sinkron Manual: Web → Server`.

---

## [v.0.2.0-Release] — 2026-11-26

### Added
- **Arsitektur Sinkronisasi Lintas Domain (`Username-Based Portable Passport`)**:
  - Memastikan progres siswa (`XP`, `koin`, `avatar 3D`, `badge`, `riwayat quiz`) tetap melekat pada username yang sama saat berpindah hosting/domain tanpa migrasi manual.
  - Integrasi **Firebase Authentication (Google Parent Login)** dan **Cloud Firestore** dengan aturan keamanan (`firestore.rules`) untuk sinkronisasi otomatis antar-perangkat.
- **Sistem Leveling 15 Tingkat & Lencana Prestasi**:
  - Kalibrasi level `Lv.1 (Langkah Awal)` hingga `Lv.15` berdasarkan total XP adil dari 14 mata pelajaran dan durasi jadwal ujian ASAS, lengkap dengan bar progres XP pada profil avatar anak.
  - Deteksi otomatis pencapaian medali & stiker prestasi di `handleResultSaved` (termasuk rekor waktu cepat dan skor sempurna).
- **Dukungan PWA & Night Study Dark Mode**:
  - Web App Manifest, Service Worker offline cache, `PWAInstallButton` (beserta panduan *Add to Home Screen* iOS Safari), `OfflineIndicator`, dan tombol tema gelap/terang.
- **Backup & Restore JSON/CSV**: Ekspor rapor CSV, backup penuh `.json`, dan pemulihan data langsung dari Portal Orang Tua.

---

## [v.0.1.0-Beta] — 2026-11-25

### Added
- **Sistem Profil Siswa & Kunci Perangkat (`Device Lock Token`)**: Pendaftaran username siswa dengan link login personal dan kunci perangkat agar akun anak aman dari perubahan tidak sengaja oleh teman sekelas.
- **Avatar 3D Interaktif (`RobloxAvatar3D`) & Toko Koin (`CoinShopModal`)**:
  - Karakter 3D interaktif berbasis Three.js dengan kontrol putar kamera dan animasi emote (*Santai, Sapa, Joget, Sorak*).
  - Katalog kustomisasi lengkap: Warna Kulit, Rambut/Topi, Kacamata, Ekspresi Wajah, Baju, Celana, Aksesoris Punggung, Latar Panggung, PET, Emote, dan Bingkai Profil.
- **Papan Peringkat & Podium 3D (`RobloxPodium3D`)**: Podium Top 3 interaktif per mata pelajaran maupun gabungan seluruh mapel beserta modal kartu bagikan peringkat (`RankShare3DModal`).
- **Jadwal Ujian ASAS Terkontrol**: Pembukaan mapel otomatis mengikuti jadwal harian H-1 beserta toggle kunci jadwal oleh orang tua.

---

## [v.0.01-Beta-Release] — 2026-11-24

### Added
- **Rilis Beta Perdana Arena Belajar Kelas 4 SD/MI**:
  - **14 Mata Pelajaran Lengkap** sesuai kisi-kisi ASAS: *Matematika, Bahasa Indonesia, IPAS, Bahasa Inggris, Pendidikan Pancasila, PJOK, Seni Musik, Bahasa Jawa, Akidah Akhlak, Fikih, Al-Qur'an Hadis, Bahasa Arab, SKI,* dan *Aswaja / Ke-NU-an*.
  - **Mode Belajar Bertahap**: Pilihan mengerjakan per pos (`Pos 1` hingga `Pos 4 Boss`) atau langsung `Paket Komplit`.
  - **Mesin Quiz Interaktif (`QuizSession`)**: Umpan balik jawaban instan, pembahasan langkah demi langkah, penghitung combo streak, timer sesi, dan efek suara interaktif.
  - **Portal Pantau Orang Tua (`/pantau`)**: Ringkasan nilai rata-rata, grafik tren skor (`PerformanceChart`), daftar topik dikuasai vs perlu pendampingan, dan peta kisi-kisi pembelajaran.
