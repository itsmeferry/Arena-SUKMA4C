<p align="center">
  <img src="public/pwa-192x192.png" alt="Arena SUKMA4 Launcher Icon" width="110" height="110" />
</p>

<h1 align="center">Arena SUKMA4 · Petualangan Kisi-Kisi Kelas 4 SD/MI</h1>

<p align="center">
  Platform latihan ujian ASAS interaktif berbasis gamifikasi 3D untuk siswa kelas 4 SD/MI (14 mata pelajaran), dilengkapi sistem keadilan XP 1× per mapel, avatar 3D interaktif, podium juara, sinkronisasi lintas domain berbasis username + Firebase Cloud, serta <strong>Portal Pantau Orang Tua</strong> dengan fitur generator <strong>Laporan &amp; Rapor PDF</strong>.
</p>

---

## Daftar Isi

1. [Tangkapan Layar Aplikasi (Screenshots)](#tangkapan-layar-aplikasi-screenshots)
2. [Fitur & Fungsi Utama Aplikasi](#fitur--fungsi-utama-aplikasi)
   - [A. Arena Belajar Siswa (/)](#a-arena-belajar-siswa-)
   - [B. Mesin Quiz Interaktif 14 Mata Pelajaran & Event Minggu (/mapel, /event-minggu)](#b-mesin-quiz-interaktif-14-mata-pelajaran--event-minggu)
   - [C. Avatar 3D, Toko Koin, Diskon Level & Hierarki Item](#c-avatar-3d-toko-koin-diskon-level--hierarki-item)
   - [D. Podium Top 3 & Papan Peringkat Adil](#d-podium-top-3--papan-peringkat-adil)
   - [E. Sistem Leveling 15 Tingkat & Anti-Farming](#e-sistem-leveling-15-tingkat--anti-farming)
   - [F. Portal Pantau Orang Tua (/pantau) & Generator PDF Rapor](#f-portal-pantau-orang-tua-pantau--generator-pdf-rapor)
   - [G. Sinkronisasi Lintas Domain, Firebase Cloud & PWA](#g-sinkronisasi-lintas-domain-firebase-cloud--pwa)
3. [Daftar 14 Mata Pelajaran ASAS Kelas 4](#daftar-14-mata-pelajaran-asas-kelas-4)
4. [Struktur Proyek & Paket Ikon Launcher](#struktur-proyek--paket-ikon-launcher)
5. [Arsitektur & Endpoint API Server](#arsitektur--endpoint-api-server)
6. [Instalasi, Konfigurasi Secret & Push ke GitHub](#instalasi-konfigurasi-secret--push-ke-github)
7. [Riwayat Versi](#riwayat-versi)

---

## Tangkapan Layar Aplikasi (Screenshots)

### 1. Arena Belajar & Profil 3D Siswa (`/`)
Menampilkan kartu profil pribadi siswa lengkap dengan karakter 3D interaktif, progres level XP, jumlah koin, pesan penyemangat dari orang tua, emblem `SUKMA Official` (jika mengenakan perlengkapan SUKMA), serta jadwal ujian harian.

![Arena Siswa dan Profil 3D](docs/screenshots/01-arena-siswa-profil.png)

### 2. Podium Top 3 3D & Papan Peringkat Gabungan / Per Mapel
Podium juara 3 besar dengan efek pencahayaan VIP (khusus saat juara mengenakan *Joget Langka*), karakter & PET pendamping 3D di atas pedestal, peringkat badge `#1` `#2` `#3`, dan daftar peringkat lengkap di bawahnya.

![Podium Top 3 3D dan Papan Peringkat](docs/screenshots/02-podium-leaderboard-3d.png)

### 3. Toko Avatar 3D & Kustomisasi Item (`CoinShopModal`)
Siswa menukarkan koin hasil belajar untuk membuka topi/rambut, kacamata, ekspresi wajah, baju, celana, sayap/ransel, latar panggung, PET (termasuk PET berkaki empat yang menapak lantai), emote joget, serta bingkai profil.

![Toko Avatar 3D dan Kustomisasi](docs/screenshots/03-toko-avatar-3d.png)

### 4. Sesi Quiz Interaktif & Pembahasan Langkah demi Langkah (`/matematika`)
Tampilan pengerjaan soal per pos (`Pos 1`–`Pos 4 Boss`) maupun `Paket Komplit` lengkap dengan penghitung waktu, progres soal, indikator kombo jawaban benar berturut-turut, dan status keadilan XP (`1×/Mapel`).

![Sesi Quiz Interaktif](docs/screenshots/04-sesi-quiz-interaktif.png)

### 5. Portal Pantau Orang Tua (`/pantau`)
Dasbor terpisah khusus orang tua/wali untuk memantau progres tiap anak, mengedit username, mengunci perangkat anak, mengatur target KKM & kunci jadwal harian H-1, melakukan backup/restore `.json`/`.csv`, dan menyinkronkan data ke cloud.

![Portal Pantau Orang Tua](docs/screenshots/05-portal-orang-tua.png)

### 6. Pembuat Laporan & Rapor PDF Siswa (`ParentStudentReportModal`)
Modal pratinjau laporan yang dapat difilter berdasarkan anak dan mata pelajaran, dilengkapi tombol **Cetak / Simpan PDF** dan **Unduh Rapor (.html)**.

![Modal Pratinjau Laporan PDF Rapor](docs/screenshots/06-laporan-rapor-pdf.png)

### 7. Dokumen Rapor Siap Cetak A4 (Grafik Tren SVG + Tabel Capaian + Riwayat Lengkap)
Tampilan dokumen rapor formal yang tetap cerah dan tajam saat dicetak maupun disimpan sebagai PDF, memuat profil level siswa, 4 KPI utama, grafik tren nilai kronologis vs garis target KKM, tabel rekap per mapel, diagnosa materi kisi-kisi, dan tabel riwayat lengkap tanpa terpotong.

![Dokumen Rapor A4 Lengkap](docs/screenshots/07-dokumen-rapor-a4-lengkap.png)

---

## Fitur & Fungsi Utama Aplikasi

### A. Arena Belajar Siswa (`/`)
- **Pendaftaran & Passport Username Terkunci**: Siswa memilih atau mendaftarkan username pada perangkatnya. Akun langsung terikat dengan `lockToken` perangkat agar siswa tidak bisa mengubah profil teman sekelas secara tidak sengaja.
- **Kartu Profil Personal & Level Progress Bar (`StudentPersonalProfile`)**: Menampilkan avatar 3D langsung, status Level (`Lv.1`–`Lv.15`), progres bar XP menuju level berikutnya, total koin, lencana mapel yang sudah dituntaskan (`X/14`), medali prestasi, serta tombol akses cepat ke Toko Avatar dan panduan interaktif (*Walkthrough*).
- **Kontrol Jadwal ASAS Harian (`examSchedule.ts`)**: Saat mode kunci jadwal diaktifkan orang tua, mapel terbuka secara bertahap mengikuti kalender ujian resmi (H-1 sebelum hari ujian) dan mewajibkan penyelesaian mapel hari sebelumnya lebih dulu.
- **Banner Event Spesial Hari Minggu (`SundayEventBanner`)**: Menampilkan hitungan mundur WIB langsung menuju jadwal buka/tutup (`Minggu, 06:00–17:00 WIB`), progres koin event (`X / 5.000 Koin`), dan tier diskon Toko Avatar sesuai level siswa.
- **Mode Malam (`Night Study Dark Mode`)**: Saklar tema terang/gelap di header atas agar nyaman dipakai belajar di ruangan redup pada iPad/tablet.
- **Live Activity Corner Card (`LiveActivityTicker`)**: Notifikasi ringkas di pojok kanan atas yang menampilkan avatar mini siswa lain saat meraih skor tinggi, naik peringkat, atau membuka item Langka secara real-time melalui WebSocket.

### B. Mesin Quiz Interaktif 14 Mata Pelajaran & Event Minggu
- **Mode Pos Bertahap & Paket Komplit**: Setiap mapel reguler dapat dikerjakan per Pos (*Pos 1: Pemanasan*, *Pos 2: Latihan Inti*, *Pos 3: Tantangan*, *Pos 4 Boss*) atau langsung *Paket Komplit*.
- **Event Spesial Minggu Berkah Koin (`/event-minggu`)**: Aktif otomatis hanya pada hari Minggu pukul **06:00 – 17:00 WIB**. Menyajikan maksimal **60 soal acak** dari seluruh mapel hari sebelumnya yang telah terbuka dalam **5 Pos (Pos 1–4 + Bos Akhir)** dengan hadiah koin ekstra hingga **5.000 koin per anak** (tanpa tambahan XP).
- **Pembahasan Instan & Evaluasi Topik**: Setiap soal langsung menampilkan umpan balik benar/salah, pembahasan langkah demi langkah, serta mencatat topik yang sudah dikuasai (`strongTopics`) maupun topik yang perlu diulang (`weakTopics`).
- **Efek Suara & Selebrasi (`sound.ts`, `celebration.ts`)**: Umpan balik audio untuk jawaban benar, kombo beruntun, serta konfeti otomatis saat siswa mencetak skor sempurna (`100`) atau membuka medali baru.
- **Kartu Bagikan Peringkat 3D (`RankShare3DModal`)**: Setelah selesai, siswa dapat mengunduh kartu gambar peringkat bergaya 3D lengkap dengan avatar, level, dan pencapaiannya.

### C. Avatar 3D, Toko Koin, Diskon Level & Hierarki Item
Dirender menggunakan **Three.js** dengan optimasi khusus perangkat sentuh & iPad (pembatasan DPR perangkat mobile/tablet, jeda `requestAnimationFrame` otomatis ketika kanvas berada di luar layar atau tab tidak aktif, tekstur pantulan studio bersama, dan antrean FIFO snapshot 1-per-frame):
- **Diskon Toko Berbasis Level (Khusus Minggu 06:00–17:00 WIB)**: Siswa mendapatkan potongan harga otomatis di Toko Avatar berdasarkan level mereka — **Lv.1–4 (10%)**, **Lv.5–8 (25%)**, dan **Lv.9–10+ (50%)**.
- **Kategori Item**: Warna Kulit, Rambut & Topi, Kacamata, Ekspresi Wajah, Baju, Celana, Aksesoris Punggung (Sayap, Jubah, Tas Ransel, Gitar), Latar Panggung, PET Pendamping, Emote (*Santai, Sapa, Joget, Sorak, Joget Viral Langka*), dan Bingkai Profil.
- **Hierarki Rarity Visual**:
  - **Biasa (`common`)**: Aksesori standar tanpa efek partikel khusus.
  - **Spesial (`special` — 32%)**: Skala efek ringan (`0.32×`) dengan aksen visual terarah.
  - **Eksklusif (`exclusive` — 55%)**: Efek menengah (`0.55×`) dan ukuran PET lebih besar tanpa mengambil alih tema latar baris leaderboard atau Live Card.
  - **Langka (`rare` — 100%)**: Efek partikel penuh (`1.0×`), meningkatkan tema latar panggung, mengambil alih tampilan baris kartu, dan mengubah tema Live Activity Card.
- **PET Menapak & Terbang**: PET berkaki empat (*Unta, Rusa Jawa, Cheetah, Rubah, Bunglon*) dilengkapi 4 kaki dan animasi langkah memantul di lantai panggung, sedangkan PET terbang (*Naga Api, Garuda, Burung Hantu, Kumbang*) melayang proporsional di sisi avatar.
- **Emblem SUKMA Official**: Otomatis menampilkan logo SUKMA pada profil, bingkai avatar, dan papan nama podium saat siswa memakai perlengkapan bertema SUKMA.

### D. Podium Top 3 & Papan Peringkat Adil
- **Podium 3D Top 3 (`RobloxPodium3D`)**: Pedestal juara #1, #2, dan #3 dengan jarak yang lega agar karakter dan PET tidak saling bertumpuk, dilengkapi badge peringkat di atas kepala karakter.
- **Joget Langka VIP Stage**: Apabila salah satu juara Top 3 mengenakan emote *Joget Langka* (`emote_viral_hop`), panggung podium otomatis menampilkan sorotan kerucut VIP, cincin emas prismatik berputar, dan lencana panggung mewah.
- **Peringkat Gabungan & Per Mapel (`SubjectLeaderboard`)**: Orang tua maupun siswa dapat memfilter peringkat keseluruhan maupun khusus 1 mata pelajaran.

### E. Sistem Leveling 15 Tingkat & Anti-Farming
- **Aturan XP Adil (`1× per Mapel`)**: Tambahan XP hanya dihitung pada penyelesaian sah pertama di tiap mata pelajaran (`completed_first_attempt`). Mengulang mapel yang sudah selesai tetap melatih pemahaman dan bisa memperbaiki skor terbaik, tetapi memberi `0 XP` agar persaingan ranking adil.
- **Penghapusan Celah Skor & Double-Coin**: Rumus ranking (`computeFairRankingPoints`) tidak lagi memakai bonus `improvementDelta`, dan sistem koin mencegah *double farming* antara mode `Paket Komplit` dan `Pos 1–4` pada mapel yang sama.
- **Kalibrasi 15 Level**: Disusun dari `Lv.1 (Langkah Awal)` pada `0 XP` hingga `Lv.15 (Legenda Para Juara)` pada `11.000 XP` agar selaras dengan total ~11.270–12.950 XP maksimal dari seluruh 14 mapel selama periode ujian ASAS.
- **Deteksi Pencapaian (`achievements.ts`)**: Mendeteksi medali dan stiker prestasi secara otomatis di server dan `handleResultSaved` (kecepatan waktu penyelesaian, skor sempurna 100, ketuntasan mapel umum/PAI, rekor combo, dll.).

### F. Portal Pantau Orang Tua (`/pantau`) & Generator PDF Rapor
- **Manajemen Profil Anak**: Tambah anak baru, edit username, lihat koin & XP adil, salin link login personal (`/?masuk=...&token=...`), ikat/reset kunci perangkat, dan **hapus profil anak secara permanen** (dilengkapi sistem *tombstone* server + batch delete Firestore agar profil yang dihapus tidak kembali setelah refresh).
- **Laporan & Rapor PDF Siswa (`ParentStudentReportModal`)**:
  - Membuka pratinjau dokumen **Rapor Belajar A4** untuk 1 anak tertentu maupun rekap seluruh anak, dengan filter mapel dan opsi bagian laporan.
  - Menampilkan **Grafik Tren Skor Kronologis** berbasis SVG murni (*print-safe*) beserta garis batas Target KKM dan grafik batang perbandingan nilai terbaik tiap mapel.
  - Menyajikan **Tabel Rekap Capaian per Mapel**, **Diagnosa Topik Dikuasai vs Perlu Pendampingan**, **Riwayat Lengkap Pengerjaan Quiz** tanpa pemotongan scroll, serta **Kolom Tanda Tangan Orang Tua**.
  - Mendukung **Cetak / Simpan sebagai PDF** langsung (`@media print` A4 putih-bersih) maupun **Unduh Rapor (.html)** mandiri untuk dibuka offline atau disimpan menjadi PDF di iPad/HP.
- **Grafik Interaktif (`PerformanceChart`) & Diagnosa Kisi-Kisi**: Grafik garis/batang interaktif berbasis Recharts serta peta kisi-kisi lengkap 14 mapel.
- **Pengaturan Target KKM, Pesan Penyemangat & Kunci Jadwal**: Perubahan tersimpan ke server dan tampil langsung di beranda siswa.
- **Ekspor CSV, Backup `.json` & Restore**: Mengunduh rapor mentah `.csv` dan cadangan lengkap seluruh database `.json` beserta tombol pulihkan.

### G. Sinkronisasi Lintas Domain, Firebase Cloud & PWA
- **Auto-Save + Tombol Sinkron Manual Tunggal**: Seluruh hasil quiz, pembelian toko, edit username, dan penghapusan profil otomatis tersimpan ke server (dan Cloud Firestore bila orang tua masuk dengan Google). Tersedia 1 tombol **`Sinkron Manual: Web → Server`** untuk memaksa unggah kondisi lokal ke server kapan pun dibutuhkan.
- **Portable Username Passport (`server/usernameSync.ts`)**: Ketika aplikasi dipublikasikan ulang atau berganti domain (misal dari `kisi-kisi-asas.ai.studio` ke `arena-sukma4`), username siswa yang sama otomatis terikat ke data kanonik beserta histori quiz dari CSV/JSON terbaru.
- **Progressive Web App (PWA)**: Mendukung instalasi ke *Home Screen* iPadOS/Android/Desktop via `PWAInstallButton`, Service Worker cache offline (`public/sw.js`), dan indikator koneksi (`OfflineIndicator`).

---

## Daftar 14 Mata Pelajaran ASAS Kelas 4

| No | Mata Pelajaran | Kategori | Rute Langsung | Fokus Materi Kisi-Kisi |
|---:|---|---|---:|---|
| 1 | Matematika | Umum | `/matematika` | Pecahan, Desimal, Bangun Datar, Panjang & Massa |
| 2 | Bahasa Indonesia | Umum | `/bahasa-indonesia` | Cerita Anak, Kalimat Transitif/Intransitif, Imbuhan & Denah |
| 3 | IPAS | Umum | `/ipas` | Nilai Uang & Perniagaan, Peta & Pemda, Wujud Zat |
| 4 | Bahasa Inggris | Umum | `/bahasa-inggris` | Shapes, Telling Time, Comparative Degree & Do/Does |
| 5 | Pendidikan Pancasila | Umum | `/pendidikan-pancasila` | Lingkungan RT/RW/Kelurahan, Keberagaman & Gotong Royong |
| 6 | PJOK | Umum | `/pjok` | Gerak Dasar, Permainan Bola & Kasti, Senam Irama & Lantai |
| 7 | Seni Musik | Umum | `/seni-musik` | Alat Musik & Perawatannya, Tangga Nada, Tempo & Dinamika |
| 8 | Bahasa Jawa | PAI & Mulok | `/bahasa-jawa` | Geguritan, Pacelathon Hemat Energi, Crita Rakyat & Narasi |
| 9 | Akidah Akhlak | PAI & Mulok | `/akidah-akhlak` | Kitab Allah, Asmaul Husna Al-Waliy & Al-‘Alim, Amanah |
| 10 | Fikih | PAI & Mulok | `/fikih` | Salat Jamak & Qasar, Salat Orang Sakit & Musafir |
| 11 | Al-Qur’an Hadis | PAI & Mulok | `/quran-hadis` | Al-‘Aṣr, Quraisy, Al-Mā‘ūn, At-Takāṣur, Idzhar-Ikhfa’ |
| 12 | Bahasa Arab | PAI & Mulok | `/bahasa-arab` | Al-‘Unwān (Alamat), Al-Mihnah (Profesi) & Amalī (Cita-Cita) |
| 13 | SKI | PAI & Mulok | `/ski` | Kerasulan Nabi Muhammad saw. & Ketabahan Dakwah |
| 14 | Aswaja Ke-NU-an | PAI & Mulok | `/aswaja` | Islam Nusantara & NU, Adab Al-Qur’an & Menghormati Ulama |

---

## Struktur Proyek & Paket Ikon Launcher

```text
├── app/src/main/res/                  # Paket Android Launcher Resmi Arena SUKMA4
│   ├── drawable-nodpi/ic_launcher_foreground.png
│   ├── mipmap-anydpi-v26/{ic_launcher,ic_launcher_round}.xml
│   ├── mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/{ic_launcher,ic_launcher_round}.png
│   └── values/colors.xml              # Background adaptif (#F2EDFF)
├── public/                            # Aset Web & PWA Launcher
│   ├── favicon.ico (16/32/48), favicon-16x16.png, favicon-32x32.png
│   ├── apple-touch-icon.png (180x180)
│   ├── pwa-192x192.png, pwa-512x512.png, pwa-maskable-512x512.png
│   ├── launcher-master-1024.png       # Master Icon 1024x1024
│   ├── manifest.webmanifest           # Web App Manifest
│   └── sw.js                          # Service Worker offline cache (v3)
├── server/
│   └── usernameSync.ts                # Sinkronisasi CSV/JSON, normalisasi & tombstone
├── src/
│   ├── components/
│   │   ├── StudentArena.tsx           # Lobi & profil utama siswa
│   │   ├── StudentPersonalProfile.tsx # Kartu profil, level bar & emblem SUKMA
│   │   ├── QuizSession.tsx            # Mesin quiz, timer, pembahasan & selebrasi
│   │   ├── RobloxAvatar3D.tsx         # Renderer Avatar 3D Three.js & FIFO snapshot
│   │   ├── RobloxPodium3D.tsx         # Panggung Podium Top 3 3D + VIP Joget Langka
│   │   ├── CoinShopModal.tsx          # Toko kustomisasi item & PET
│   │   ├── ParentHub.tsx              # Portal Pemantauan Orang Tua (/pantau)
│   │   ├── ParentStudentReportModal.tsx # Generator Laporan & Rapor PDF/HTML A4
│   │   ├── PerformanceChart.tsx       # Grafik tren & perbandingan mapel (Recharts)
│   │   ├── AchievementBadges.tsx      # Grid medali & stiker prestasi
│   │   ├── LiveActivityTicker.tsx     # Kartu aktivitas real-time sudut kanan atas
│   │   └── ...
│   ├── data/                          # Bank soal 14 mapel, katalog toko & jadwal ASAS
│   ├── services/firebaseClient.ts     # Integrasi Firebase Auth & Cloud Firestore
│   └── utils/                         # Leveling 15 tingkat, pencapaian, suara & helper
├── scripts/
│   ├── sync-students.ts               # Skrip CLI sinkronisasi CSV & normalisasi data
│   └── push-github.mjs                # Skrip CLI push aman ke GitHub via GITHUB_TOKEN
├── server.ts                          # Backend Express + Vite + WebSocket /ws
├── CHANGELOG.md                       # Catatan versi mulai v.0.01-Beta-Release
└── README.md                          # Dokumentasi utama
```

---

## Arsitektur & Endpoint API Server

Server backend (`server.ts`) berjalan di port `3000` dengan Express + WebSocket (`/ws`) serta persistensi JSON atomik (`data/students.json`, `data/results.json`, `data/config.json`, `data/deleted-students.json`):

- `GET /api/config` & `POST /api/config` — Memuat dan memperbarui konfigurasi orang tua (KKM, pesan penyemangat, jadwal harian).
- `GET /api/students` & `GET /api/parent/students` — Daftar siswa publik serta daftar lengkap dengan `lockToken` untuk manajemen perangkat di Portal Orang Tua.
- `POST /api/students` & `POST /api/students/sync-username` — Pendaftaran / ubah username baru serta sinkronisasi passport lintas domain.
- `POST /api/students/:id/shop/buy` & `POST /api/students/:id/shop/equip` — Transaksi pembelian dan pemasangan item avatar 3D dengan validasi koin di server.
- `DELETE /api/students/:id` — Penghapusan permanen siswa beserta pencatatan *tombstone* agar tidak kembali setelah refresh.
- `POST /api/results` — Simpan hasil quiz dengan perhitungan keadilan XP 1×/Mapel, anti double-coin, deteksi pencapaian, dan siaran WebSocket ke Live Activity Card.
- `GET /api/sunday-event/status` — Mengambil status jam buka Event Minggu (`06:00–17:00 WIB`), mapel sumber acak, tier diskon level, dan progres koin event siswa.
- `GET /api/students/:id/passport` & `POST /api/sync/cloud-merge` — Sinkronisasi passport siswa & penggabungan data Cloud Firestore ↔ Server.
- `GET /api/parent/backup` & `POST /api/parent/restore` — Ekspor dan pemulihan cadangan database lengkap berformat `.json`.

---

## Instalasi, Konfigurasi Secret & Push ke GitHub

### Menjalankan Secara Lokal
```bash
npm install
npm run sync:students   # Opsional: sinkronisasi & normalisasi ulang data CSV siswa
npm run dev             # Menjalankan Express + Vite di http://localhost:3000
```

### Build Produksi & Cek Kualitas Kode
```bash
npm run lint
npm run build
npm run start
```

### Mengisi Secret `GITHUB_TOKEN` & Push ke GitHub
1. Buat **Personal Access Token (PAT)** di GitHub (`Settings` → `Developer settings` → `Personal access tokens` dengan akses **repo** / **Contents: Read and write** untuk `itsmeferry/Arena-SUKMA4C`).
2. Di **Google AI Studio**, buka panel **Secrets** (ikon kunci/gembok di bilah samping atau pengaturan proyek).
3. Klik **Add Secret**, lalu isi:
   - **Name**: `GITHUB_TOKEN`
   - **Value**: tempelkan token GitHub Anda
4. Simpan Secret, lalu jalankan perintah berikut (atau minta asisten mengeksekusinya setelah token disimpan):
   ```bash
   npm run push:github
   ```

---

## Riwayat Versi

Lihat catatan perubahan selengkapnya sejak rilis awal **`v.0.01-Beta-Release`** pada file [`CHANGELOG.md`](./CHANGELOG.md).
