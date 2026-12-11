<p align="center">
  <img src="docs/readme/pintarverse-header.svg" alt="PintarVerse — Dunia Belajar, Arena Juara" width="100%" />
</p>

<p align="center">
  <img src="public/pwa-192x192.png" alt="Ikon PintarVerse" width="84" height="84" />
</p>

<p align="center">
  <strong>Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!</strong><br />
  PintarVerse adalah dunia belajar interaktif multi-sekolah &amp; multi-jenjang terisolasi untuk <strong>Kelas 4 SD (14 Mapel ASAS)</strong> dan <strong>Kelas 8 SMP (40 Soal Prediksi OSN IPA + Video Penjelasan 3D Interaktif)</strong> yang memadukan materi pelajaran, petualangan 3D, permainan edukatif, Rawat 3D PET berevolusi 5 tingkat, Notifikasi Swipe, dan tantangan bersama teman.
</p>

<p align="center">
  <a href="https://github.com/itsmeferry/Arena-SUKMA4C"><img src="https://img.shields.io/badge/GitHub-PintarVerse-3157D5?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <img src="https://img.shields.io/badge/Release-v.1.2.1--PintarVerse-F59E0B?style=flat-square" alt="Release v.1.2.1-PintarVerse" />
  <img src="https://img.shields.io/badge/Platform-HP%20%7C%20iPad%20%7C%20Foldable%20%7C%20PC-168C78?style=flat-square" alt="Multi Platform" />
  <img src="https://img.shields.io/badge/Experience-Interactive%203D-7257D5?style=flat-square" alt="Interactive 3D" />
</p>

---

## Daftar Isi

- [Tentang PintarVerse](#tentang-pintarverse)
- [Pembaruan Terbaru (`v.1.2.1-PintarVerse`)](#pembaruan-terbaru-v121-pintarverse)
- [Menu & Area Utama](#menu--area-utama)
- [Fitur Unggulan](#fitur-unggulan)
- [Materi Pembelajaran](#materi-pembelajaran)
- [Galeri Aplikasi Lintas Platform & Per Fitur](#galeri-aplikasi-lintas-platform--per-fitur)
  - [Tampilan Lintas 6 Platform (HP, Foldable, iPad & Laptop/PC)](#tampilan-lintas-6-platform-hp-foldable-ipad--laptoppc)
  - [Screenshot Lengkap Per Fitur & Per Menu](#screenshot-lengkap-per-fitur--per-menu)
- [Struktur Proyek](#struktur-proyek)
- [Endpoint API Server](#endpoint-api-server)
- [Menjalankan Proyek](#menjalankan-proyek)
- [Riwayat Versi](#riwayat-versi)
- [Lisensi](#lisensi)

---

<p align="center"><img src="docs/readme/sections/01-overview.svg" alt="Tentang PintarVerse" width="100%" /></p>

## Tentang PintarVerse

PintarVerse dirancang untuk membuat kegiatan belajar terasa seperti sebuah petualangan. Siswa dapat mempelajari materi, menyelesaikan kuis, menjelajahi lingkungan 3D, merawat dan mengevolusikan 3D PET, mengkustomisasi avatar, serta mengumpulkan pencapaian melalui aktivitas belajar.

**Fokus pengalaman:**
- Pembelajaran terisolasi untuk **Kelas 4 SD (14 Mapel ASAS)** dan **Kelas 8 SMP (Arena Sains OSN IPA)**.
- Tampilan responsif terverifikasi **0px *horizontal overflow*** untuk **HP**, **Foldable (Cover & Unfolded)**, **iPad (Portrait & Landscape)**, dan **Laptop/PC**.
- Pengalaman belajar yang menggabungkan eksplorasi 3D, latihan, gim Duel 1v1 & Co-Op Raid, sistem hadiah transparan di Beranda, dan progres jangka panjang.
- Area pendampingan khusus dengan **Portal RBAC** bagi **Orang Tua (`/pantau`)**, **Guru (`/guru`)**, dan **Admin CMS (`/admin`)** lengkap dengan **Reset PIN** serta **Rapor PDF A4**.

---

<p align="center"><img src="docs/readme/sections/02-whats-new.svg" alt="Pembaruan Terbaru PintarVerse" width="100%" /></p>

## Pembaruan Terbaru (`v.1.2.1-PintarVerse`)

### Rilis `v.1.2.1-PintarVerse` (2026-12-11)
- **Notifikasi Swipe 1-per-1 & Hapus Semua (`GameLobbyChrome.tsx`, `LiveActivityTicker.tsx`)**:
  - Kartu di panel **Notifikasi & Update HP** mendukung gestur **geser kanan/kiri (*swipe-to-dismiss*)** maupun tombol `×` untuk menghapus satu per satu, tombol **`Hapus Semua`**, dan **`Tampilkan Ulang`** yang persisten per akun siswa & siklus `07.00 WIB`.
  - Toast aktivitas langsung diposisikan ke kanan bawah agar tidak menutupi panel notifikasi saat terbuka.
- **Perbaikan Bug Reset-0 & Evolusi 5 Tingkat Nyata Rawat 3D PET (`engagementCatalog.ts`, `server/engagement.ts`, `robloxAvatarBuilder.ts`, `EngagementHubModal.tsx`, `RobloxAvatar3D.tsx`)**:
  - Memperbaiki sinkronisasi server & penggabungan state klien `petCareByPetId` agar progres level & XP PET tetap persisten setelah halaman di-refresh.
  - Menghadirkan **5 Tahap Evolusi Visual 3D Nyata**: `Lv.1 Tunas Sahabat (0 XP)` → `Lv.2 Bangkit Berkalung (+8.5% ukuran, kalung emas & permata dada, 90 XP)` → `Lv.3 Penjaga Bersayap (+17% ukuran, sayap kristal & cincin aura emas, 200 XP)` → `Lv.4 Penjaga Kerajaan (+25.5% ukuran, mahkota & 4 permata orbit, 350 XP)` → `Lv.5 Mythic Apex MAX (+34% ukuran, mahkota Maharaja 5 paku, sayap puncak, halo ganda & 6 bintang orbit, 550–700 XP)`.
  - Menetapkan **batas maksimal upgrade (`700 XP`)**, **batas jatah camilan harian (`10/10` reset `07.00 WIB`)**, aksi **`Elus Gratis (+15 XP)`**, serta memperbaiki tata letak kontrol Zoom/360° `RobloxAvatar3D`.
- **Hub Klaim Hadiah Koin Jelas di Beranda (`#home-unclaimed-rewards`)**:
  - Seluruh hadiah yang belum diklaim (Daily Check-In `07.00 WIB`, Tier Season Pass terbuka, dan Misi Harian selesai) ditampilkan menonjol di Beranda lengkap dengan tombol **`Klaim`**, **`Klaim Semua`**, lencana angka pada tab **`Hadiah`**, kartu pengingat di laci Notifikasi, dan push notifikasi ke HP anak.

### Ringkasan `v.1.2.0-PintarVerse` (2026-12-10)
- Rebranding penuh ke **PintarVerse · Dunia Belajar, Arena Juara**, **Co-Op Arena Raid Boss Progresif `Lv.1–Lv.5`** dengan soal acak harian/sesi, **Level 1–20 + 13 Medali Baru**, **Check-In Harian Reset 07.00 WIB**, **Tombol Logout + Pengaman PIN 4–6 Digit + Reset PIN Ortu/Admin**, **Banner & Popup Duel 1v1 Mabar**, serta perapian **Announcement Ticker**.

---

<p align="center"><img src="docs/readme/sections/09-menu.svg" alt="Menu dan area utama PintarVerse" width="100%" /></p>

## Menu & Area Utama

| Area | Yang dapat dilakukan |
|---|---|
| **Beranda (`#home-unclaimed-rewards` & Lobi 3D)** | Mengklaim langsung hadiah koin (Check-In, Season Pass, Misi), memantau status PIN, memilih Kampus/Sekolah, dan melihat avatar + PET 3D di panggung utama. |
| **Notifikasi & Update HP** | Membaca info hadiah belum diklaim, pengingat PIN, Check-In 07.00 WIB, Raid Boss, Duel 1v1 & pesan ortu; mendukung **geser kanan/kiri** atau `×` untuk hapus 1-per-1 serta **Hapus Semua**. |
| **Rawat Pet 3D & Streak (`EngagementHubModal`)** | Absen harian reset `07.00 WIB`, memberi makan & elus gratis 3D PET hingga **Lv.5 Mythic Apex MAX (`700 XP`)**, serta klaim **Season Pass & Gelar**. |
| **Arena Belajar (`/matematika`, dll.)** | Memilih mata pelajaran SD/SMP dan mengerjakan 4 mode kuis interaktif lengkap dengan pembahasan & video 3D. |
| **PintarVerse Academy (`/academy`)** | Mempelajari konsep materi terstruktur, diagram visual, dan contoh soal bertahap per bab. |
| **Dunia Belajar 3D (`/dunia`)** | Menjelajahi peta pulau 3D berbasis Three.js dan memasuki pos belajar setiap mata pelajaran. |
| **Arena Tantangan (`Duel 1v1` & `Co-Op Raid`)** | Duel adu cepat dengan Kode Room teman atau Bot Kiko, serta Co-Op Arena Raid Boss progresif `Lv.1–Lv.5`. |
| **Studio Avatar 360° & Toko Koin** | Mengatur karakter Putra/Putri, kostum, aksesori, efek baju, bingkai, emote viral, dan PET pendamping dengan putaran 360° & zoom. |
| **Profil, Prestasi & Podium Top 3** | Memantau Level 1–20 (`XP Ditahan`), 51+ medali prestasi, panggung Podium Juara 3D, pembuatan PIN Login, serta tombol **Keluar / Ganti Akun**. |
| **Portal Pendamping (`/pantau`, `/guru`, `/admin`)** | Area RBAC Orang Tua, Guru, dan Admin CMS untuk memantau hasil, mereset PIN anak, mengelola bank soal 6 tipe, dan mencetak **Rapor PDF A4**. |

---

<p align="center"><img src="docs/readme/sections/04-features.svg" alt="Fitur unggulan PintarVerse" width="100%" /></p>

## Fitur Unggulan

<details open>
<summary><strong>1. Hub Hadiah Beranda &amp; Notifikasi Swipe 1-per-1 / Hapus Semua</strong></summary>

- Kartu **`Hadiah Koin & Bonus Siap Diklaim!`** tampil langsung di Beranda agar anak tidak pernah melewatkan koin Check-In, Season Pass, dan Misi Harian, disertai tombol **`Klaim`** per item dan **`Klaim Semua`**.
- Panel **Notifikasi & Update HP** mendukung gestur **geser kanan/kiri (`>= 62px`)**, tombol `×` per kartu, tombol **`Hapus Semua`**, dan **`Tampilkan Ulang`** yang tersimpan per siswa & siklus `07.00 WIB`.
- Push notification HP otomatis mengingatkan akun tanpa PIN, hadiah koin yang belum diklaim, Check-In harian, Raid Boss baru, Event Minggu/Jum’at, dan ajakan Duel 1v1 Mabar.

</details>

<details open>
<summary><strong>2. Rawat 3D PET dengan Evolusi 5 Tingkat Nyata &amp; Persistensi Anti-Reset</strong></summary>

- Progres XP & level PET tersimpan atomik di server (`data/engagement.json`) serta disinkronkan secara defensif di klien sehingga tidak kembali ke `0` saat refresh.
- Transformasi visual 3D bertahap di seluruh scene (`Lv.1 Tunas Sahabat` → `Lv.2 Bangkit Berkalung` → `Lv.3 Penjaga Bersayap` → `Lv.4 Penjaga Kerajaan` → `Lv.5 Mythic Apex MAX`) mencakup pembesaran ukuran (+34%), kalung & permata dada, sayap energi 3D, cincin aura emas, mahkota Maharaja, halo ganda, dan 6 permata orbit.
- Dilengkapi batas maksimal `700 XP`, batas makan `10/10` per hari (`reset 07.00 WIB`), dan tombol harian **`Elus Gratis (+15 XP)`**.

</details>

<details>
<summary><strong>3. Dunia 3D, Avatar Roblox R15 Putra/Putri &amp; Podium Juara</strong></summary>

- Dunia Belajar 3D (`/dunia`) menampilkan 6 pulau tematik SD / 5 zona SMP berbasis Three.js.
- Avatar 3D R15 mendukung mode Putra & Putri, 82 item toko + 54 opsi gratis, **Naga Api**, **Water Phoenix**, **Singa Emas**, emote viral, serta **Podium Top 3 3D** dan kartu bagikan prestasi (`RankShare3DModal`).

</details>

<details>
<summary><strong>4. Tantangan Duel 1v1 Mabar, Co-Op Raid Boss Lv.1–5 &amp; Level 20 Supreme</strong></summary>

- **Co-Op Arena Raid Boss (`LiveRaidModal`)**: Soal diacak setiap hari dan setiap sesi; menumbangkan satu Boss langsung membuka Boss berikutnya dengan tingkat kesulitan yang semakin tinggi (`Lv.1–Lv.5`).
- **Duel 1v1 & Mabar Live (`MiniGameHubModal`)**: Buat Kode Room via WebSocket untuk bertanding dengan teman atau berlatih melawan Bot Kiko.
- **Leveling Hingga Lv.20 + `XP Ditahan`** (`bankedOverflowXp`) dan **51+ Medali/Lencana Prestasi**.

</details>

<details>
<summary><strong>5. Keamanan Akun Anak &amp; Portal RBAC (`/pantau`, `/guru`, `/admin`)</strong></summary>

- Isolasi jenjang **Kelas 4 SD (`sd-4`)** vs **Kelas 8 SMP (`smp-8`)** serta pemilih Kampus/Sekolah.
- Onboarding berjenjang, PIN Login 4–6 digit (`scryptSync`), tombol **Keluar / Ganti Akun (Logout)** dengan peringatan PIN, serta **Reset PIN & Tautan Masuk Sekali Klik** dari Portal Orang Tua dan Admin.
- Editor **Content Studio CMS** bank soal 6 tipe (*dry-run* CSV/JSON) dan generator **Rapor PDF A4**.

</details>

---

<p align="center"><img src="docs/readme/sections/05-curriculum.svg" alt="Materi pembelajaran PintarVerse" width="100%" /></p>

## Materi Pembelajaran

### Kelas 4 SD (14 Mapel ASAS)

| Kelompok | Mata Pelajaran |
|---|---|
| **Umum** | Matematika (`/matematika`), Bahasa Indonesia (`/bahasa-indonesia`), IPAS (`/ipas`), Bahasa Inggris (`/bahasa-inggris`), Pendidikan Pancasila (`/pendidikan-pancasila`), PJOK (`/pjok`), Seni Musik (`/seni-musik`) |
| **PAI & Muatan Lokal** | Bahasa Jawa (`/bahasa-jawa`), Akidah Akhlak (`/akidah-akhlak`), Fikih (`/fikih`), Al-Qur’an Hadis (`/quran-hadis`), Bahasa Arab (`/bahasa-arab`), SKI (`/ski`), Aswaja Ke-NU-an (`/aswaja`) |

### Kelas 8 SMP · Arena Sains (4 Modul / 40 Soal OSN IPA Provinsi + Video 3D)

1. **Biologi Sel, Fisiologi & Genetika** (`/smp8-biologi-sel`) — No. 1–10 (Kloroplas Daun, Termoregulasi, Osmosis, Nefron, Dihibrid)
2. **Klasifikasi, DNA & Bioteknologi** (`/smp8-ekologi-biotek`) — No. 11–20 (Pteridophyta, Transgenik, PCR DNA, Forensik, Fermentasi)
3. **Mekanika, Fluida & Kalor** (`/smp8-mekanika-fluida`) — No. 21–30 (Angka Penting, Asas Black, Grafik v–t, Pascal, Bandul, Bidang Miring)
4. **Optik, Listrik, Induksi & Antariksa** (`/smp8-listrik-optik-antariksa`) — No. 31–40 (Pemuaian, Bunyi, Sentripetal, Rotasi Bumi, Lup, Faraday, Parabola)

---

<p align="center"><img src="docs/readme/sections/03-gallery.svg" alt="Galeri aplikasi PintarVerse" width="100%" /></p>

## Galeri Aplikasi Lintas Platform & Per Fitur

Seluruh tangkapan layar di bawah ini diambil langsung dari aplikasi aktual **PintarVerse** di port `3000`, terverifikasi **0px *horizontal overflow*** pada **6 ukuran perangkat** dan menampilkan detail setiap menu & fitur utama.

### Tampilan Lintas 6 Platform (HP, Foldable, iPad & Laptop/PC)

Memperlihatkan tata letak responsif Beranda beserta kartu **Hadiah Koin & Bonus Siap Diklaim**, banner Duel 1v1 Mabar, Bento HUD, dan navigasi adaptif dari layar sempit Foldable Cover hingga Monitor Desktop:

| Laptop / PC (`1440×900`) | iPad Landscape (`1024×768`) |
| :---: | :---: |
| ![Beranda Laptop PC](docs/screenshots/home-laptop.png) | ![Beranda iPad Landscape](docs/screenshots/home-ipad-landscape.png) |

| iPad Portrait (`768×1024`) | Foldable Unfolded (`840×674`) |
| :---: | :---: |
| ![Beranda iPad Portrait](docs/screenshots/home-ipad-portrait.png) | ![Beranda Foldable Unfolded](docs/screenshots/home-foldable-unfolded.png) |

| Foldable Cover (`344×882`) | HP Mobile (`390×844`) |
| :---: | :---: |
| ![Beranda Foldable Cover](docs/screenshots/home-foldable-cover.png) | ![Beranda HP Mobile](docs/screenshots/home-hp.png) |

### Screenshot Lengkap Per Fitur & Per Menu

#### A. Fitur Terbaru (`v.1.2.1-PintarVerse`): Notifikasi Swipe & Evolusi 3D PET

| Notifikasi Swipe 1-per-1, Tombol `×`, `Hapus Semua` & Alert Hadiah Koin | Rawat 3D PET · Evolusi Lv.5 Mythic Apex MAX, Mahkota Maharaja & Batas 10/10 |
| :---: | :---: |
| ![Notifikasi Swipe dan Hapus Semua](docs/screenshots/16-notifikasi-swipe-hapus.png) | ![Rawat 3D Pet Evolusi Lv.5](docs/screenshots/17-rawat-pet-3d-evolusi.png) |

#### B. Onboarding, Panggung 3D Lobi, Podium & Studio Avatar

| Onboarding Jenjang & Ticker Pembaruan (Desktop) | Onboarding Jenjang & Ticker Pembaruan (Mobile) |
| :---: | :---: |
| ![Onboarding Ticker Desktop](docs/screenshots/13-onboarding-ticker-fixed.png) | ![Onboarding Ticker Mobile](docs/screenshots/13-onboarding-ticker-mobile.png) |

| Panggung Lobi 3D + Avatar & PET Lv.5 + Misi Harian | Podium Top 3 3D & Papan Peringkat |
| :---: | :---: |
| ![Panggung Lobi 3D PintarVerse](docs/screenshots/01-arena-siswa-profil.png) | ![Podium Top 3 3D dan Leaderboard](docs/screenshots/02-podium-leaderboard-3d.png) |

| Character Studio 360° & Toko Koin | Sesi Kuis Interaktif & Peta Pos |
| :---: | :---: |
| ![Studio Avatar 3D dan Toko Koin](docs/screenshots/03-toko-avatar-3d.png) | ![Sesi Kuis Interaktif](docs/screenshots/04-sesi-quiz-interaktif.png) |

#### C. Mode Permainan, Streak Check-In, Dunia Belajar 3D & Academy

| Duel 1v1 & Mabar Live Bareng Teman / Bot Kiko | Co-Op Arena Live Quiz Raid Boss Progresif (Lv.1–5) |
| :---: | :---: |
| ![Duel 1v1 dan Mabar](docs/screenshots/08-duel-1v1-mabar.png) | ![Co-Op Live Raid Boss](docs/screenshots/09-coop-live-raid-boss.png) |

| Check-In Harian Reset 07.00 WIB & 51+ Medali Prestasi | Dunia Belajar 3D (`/dunia`) |
| :---: | :---: |
| ![Check-In 07.00 WIB dan Medali](docs/screenshots/10-engagement-checkin-achievements.png) | ![Dunia Belajar 3D](docs/screenshots/11-dunia-belajar-3d.png) |

| PintarVerse Academy (`/academy`) |
| :---: |
| ![PintarVerse Academy](docs/screenshots/12-pintarverse-academy.png) |

#### D. Portal Orang Tua, Reset PIN, Rapor PDF A4 & Admin CMS

| Portal Pantau Orang Tua (`/pantau`) | Reset PIN Anak & Tautan Masuk Sekali Klik |
| :---: | :---: |
| ![Portal Pantau Orang Tua](docs/screenshots/05-portal-orang-tua.png) | ![Reset PIN Orang Tua](docs/screenshots/05b-portal-ortu-reset-pin.png) |

| Pratinjau Laporan & Rapor PDF A4 | Studio Konten CMS & Bank Soal 6 Tipe (`/admin`) |
| :---: | :---: |
| ![Rapor PDF A4](docs/screenshots/06-laporan-rapor-pdf.png) | ![Admin Content Studio CMS](docs/screenshots/14-admin-content-studio-cms.png) |

| Manajemen Akses RBAC & Reset PIN Admin |
| :---: |
| ![Admin RBAC dan Reset PIN](docs/screenshots/15-admin-reset-pin-rbac.png) |

---

<p align="center"><img src="docs/readme/sections/06-structure.svg" alt="Struktur proyek PintarVerse" width="100%" /></p>

## Struktur Proyek

```text
├── app/src/main/res/                  # Paket Android Launcher Resmi
├── data/                              # Persistensi JSON & CSV atomik (termasuk engagement.json)
├── docs/
│   ├── readme/                        # Banner header & SVG section README
│   └── screenshots/                   # Galeri tangkapan layar 6 platform + per fitur/menu
├── public/                            # Aset Web, PWA Manifest & sw.js (pintarverse-shell-v15)
├── server/
│   ├── atomicFs.ts                    # Penulisan atomik temp-file + rename
│   ├── engagement.ts                  # Check-In 07.00 WIB, Rawat 3D Pet Lv.1–5, Season Pass & Raid
│   ├── rbac.ts & portalRoutes.ts      # Autentikasi & endpoint RBAC Parent/Teacher/Admin
│   ├── cmsValidation.ts               # Validasi bank soal 6 tipe & dry-run impor
│   └── usernameSync.ts                # Auto-sync CSV/JSON, normalisasi XP/Koin & tombstone
├── src/
│   ├── components/
│   │   ├── StudentArena.tsx           # Lobi utama PintarVerse, Hub Klaim Hadiah Beranda, Logout & 5 Tab
│   │   ├── GameLobbyChrome.tsx        # Bento Top HUD, Dock 5 Menu & Notifikasi Swipe 1-per-1 / Hapus Semua
│   │   ├── FeatureAnnouncementTicker.tsx # Banner pengumuman marquee responsif
│   │   ├── LiveRaidModal.tsx          # Co-Op Arena Raid Boss Lv.1–5 + pengacakan soal harian
│   │   ├── MiniGameHubModal.tsx       # Duel 1v1 Mabar, Tebak Cepat & Cocok Pasangan
│   │   ├── EngagementHubModal.tsx     # Daily Check-In (Reset 07.00 WIB), Rawat Pet 3D & Season Pass
│   │   ├── SukmaWorld3D.tsx           # Peta Dunia Belajar 3D (6 Pulau SD / 5 Zona SMP)
│   │   ├── SukmaAcademy.tsx           # PintarVerse Academy (Materi & Contoh Soal)
│   │   ├── QuizSession.tsx            # Mesin quiz 4 mode, timer, video 3D & pembahasan
│   │   ├── RobloxAvatar3D.tsx         # Renderer Avatar & Evolusi PET 3D
│   │   ├── RobloxPodium3D.tsx         # Panggung Podium Top 3 3D + VIP Joget Langka
│   │   ├── CoinShopModal.tsx          # Character Studio 360° & Toko Koin
│   │   └── portal/                    # Portal Orang Tua, Guru, Admin Content Studio & Reset PIN
│   ├── data/                          # 14 Mapel SD, smp8Science, engagementCatalog, shopCatalog, raid
│   ├── services/firebaseClient.ts     # Integrasi Firebase Auth & Cloud Firestore v2
│   └── utils/                         # Leveling 20 tingkat, 51+ achievements, pushNotifications & quests
├── scripts/
│   ├── sync-students.ts               # Skrip sinkronisasi & normalisasi CSV/JSON
│   └── push-github.mjs                # Skrip CLI push aman ke GitHub via GITHUB_TOKEN
├── server.ts                          # Backend Express + Vite + WebSocket /ws
├── CHANGELOG.md                       # Catatan versi kronologis PintarVerse
└── README.md                          # Dokumentasi utama
```

---

<p align="center"><img src="docs/readme/sections/07-api.svg" alt="Endpoint API Server PintarVerse" width="100%" /></p>

## Endpoint API Server

Server backend (`server.ts`) berjalan di port `3000` dengan Express + WebSocket (`/ws`):

- `GET /api/config` & `POST /api/config` — Pengaturan target KKM, pesan penyemangat, & jadwal ujian.
- `GET /api/students`, `POST /api/students`, `POST /api/students/sync-username`, `POST /api/students/:id/grade` — Daftar siswa publik, onboarding jenjang, sinkronisasi lintas perangkat & PIN login.
- `POST /api/students/:id/recovery-pin` — Setel/perbarui PIN Login 4–6 digit (`scryptSync`) dari akun siswa.
- `POST /api/portal/students/:id/reset-pin` — Reset PIN siswa atau buat tautan pemulihan sekali klik oleh Orang Tua/Admin.
- `POST /api/students/:id/shop/buy` & `POST /api/students/:id/shop/equip` — Transaksi & kustomisasi avatar/PET 3D.
- `GET /api/students/:id/engagement`, `POST /api/students/:id/checkin`, `POST /api/students/:id/pet/feed`, `POST /api/students/:id/pet/pat`, `POST /api/students/:id/season/claim`, & `POST /api/students/:id/engagement/sync-backup` — Check-In Harian (reset `07.00 WIB`), Rawat & Evolusi 3D PET Lv.1–5 (`10/10` camilan/hari, maks `700 XP`), klaim Season Pass, & progres Raid Boss/Duel.
- `POST /api/students/:id/quests/claim` — Klaim hadiah koin misi harian terverifikasi server.
- `POST /api/results` — Simpan hasil quiz dengan XP adil `1×/Mapel`, anti *double-coin*, & siaran WebSocket *live activity*.
- `GET /api/cms/public` & `/api/portal/*` — API RBAC Orang Tua, Guru, dan Admin Content Studio (impor/ekspor CSV/JSON & audit log).

---

<p align="center"><img src="docs/readme/sections/08-development.svg" alt="Menjalankan proyek PintarVerse" width="100%" /></p>

## Menjalankan Proyek

### Persyaratan
- Node.js versi LTS
- npm

### Instalasi dan pengembangan lokal
```bash
git clone https://github.com/itsmeferry/Arena-SUKMA4C.git
cd Arena-SUKMA4C
npm install
npm run dev
```

### Build produksi
```bash
npm run lint
npm run build
npm run start
```

---

## Riwayat Versi

Lihat catatan perubahan selengkapnya pada file [`CHANGELOG.md`](./CHANGELOG.md) dan [`docs/implementation/CHANGELOG.md`](./docs/implementation/CHANGELOG.md).

---

## Lisensi

PintarVerse menggunakan **MIT License untuk kode program saja**.

**Aset dan konten proyek tidak termasuk dalam lisensi MIT** dan tetap **All Rights Reserved**, termasuk namun tidak terbatas pada:
- Logo, ikon, identitas merek, ilustrasi, dan elemen desain.
- Maskot, avatar, karakter, model 3D, animasi, dan aset visual lainnya.
- Materi pembelajaran, soal, teks, audio, video, dan konten edukasi.
- Tangkapan layar aplikasi serta materi promosi.

Penggunaan, penyalinan, modifikasi, atau distribusi aset dan konten tersebut memerlukan izin tertulis dari pemilik hak. Lihat file [LICENSE](./LICENSE) untuk ketentuan lengkap dan batas cakupan lisensi.

---

<p align="center">
  <sub>© 2026 PintarVerse. Dibuat untuk menghadirkan pengalaman belajar yang lebih seru dan bermakna.</sub>
</p>
