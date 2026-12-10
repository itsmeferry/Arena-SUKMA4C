<p align="center">
  <img src="docs/readme/pintarverse-header.svg" alt="PintarVerse — Dunia Belajar, Arena Juara" width="100%" />
</p>

<p align="center">
  <img src="public/pwa-192x192.png" alt="PintarVerse Launcher Icon" width="88" height="88" />
</p>

<h1 align="center">PINTARVERSE · DUNIA BELAJAR, ARENA JUARA</h1>

<p align="center">
  <a href="https://github.com/itsmeferry/PintarVerse"><img src="https://img.shields.io/badge/Repository-PintarVerse-3157D5?style=for-the-badge&logo=github&logoColor=white" alt="GitHub repository" /></a>
  <img src="https://img.shields.io/badge/Platform-Web%20%2B%20Android-16A085?style=for-the-badge" alt="Web and Android" />
  <img src="https://img.shields.io/badge/Release-v1.2.0-7257D5?style=for-the-badge" alt="Current documented release" />
</p>

<p align="center"><img src="docs/readme/sections/01-overview.svg" alt="PintarVerse project overview" width="100%" /></p>

<p align="center">
  <strong>LEARN. PLAY. EXPLORE. ACHIEVE.</strong> — <em>Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!</em><br />
  Platform petualangan edukasi 3D multi-sekolah &amp; multi-jenjang terisolasi untuk <strong>Kelas 4 SD (14 Mapel ASAS)</strong> dan <strong>Kelas 8 SMP (40 Soal Prediksi OSN IPA Provinsi + Video Penjelasan 3D Interaktif)</strong> dengan <strong>Dunia Belajar 3D</strong>, <strong>PintarVerse Academy</strong>, <strong>Co-Op Arena Raid Boss Lv.1–5</strong>, <strong>Duel 1v1 &amp; Mabar Live</strong>, <strong>Daily Check-In (Reset 07.00 WIB)</strong>, <strong>Sistem Leveling 20 Tingkat &amp; 51+ Medali</strong>, <strong>Notifikasi Push HP</strong>, <strong>Avatar &amp; PET 3D</strong>, <strong>Studio Konten CMS RBAC</strong>, serta <strong>Portal Pantau Orang Tua</strong> dengan <strong>Reset PIN &amp; Tautan Masuk Instan</strong> dan generator <strong>Rapor PDF A4</strong>.
</p>

---

## Daftar Isi

1. [Pembaruan Terbaru (`v.1.2.0-PintarVerse`)](#pembaruan-terbaru-v120-pintarverse)
2. [Tangkapan Layar Lengkap Aplikasi (Screenshots)](#tangkapan-layar-lengkap-aplikasi-screenshots)
   - [Onboarding & Banner Ticker Pembaruan](#1-onboarding--banner-ticker-pembaruan)
   - [Tampilan Beranda Multi-Platform (Desktop, iPad & HP)](#2-tampilan-beranda-multi-platform-desktop-ipad--hp)
   - [Menu Siswa, Mode Duel 1v1, Co-Op Raid, Streak, Dunia 3D & Academy](#3-menu-siswa-mode-duel-1v1-co-op-raid-streak-dunia-3d--academy)
   - [Portal Pantau Orang Tua, Reset PIN, Rapor PDF & Admin CMS](#4-portal-pantau-orang-tua-reset-pin-rapor-pdf--admin-cms)
3. [Fitur & Arsitektur Utama](#fitur--arsitektur-utama)
4. [Daftar Mata Pelajaran (14 Mapel SD + 4 Modul OSN IPA SMP)](#daftar-mata-pelajaran-14-mapel-sd--4-modul-osn-ipa-smp)
5. [Struktur Proyek](#struktur-proyek)
6. [Endpoint API Server](#endpoint-api-server)
7. [Instalasi, Build & Push ke GitHub](#instalasi-build--push-ke-github)
8. [Riwayat Versi](#riwayat-versi)

---

<p align="center"><img src="docs/readme/sections/02-whats-new.svg" alt="Latest update" width="100%" /></p>

## Pembaruan Terbaru (`v.1.2.0-PintarVerse`)

- **Rebranding Penuh ke PintarVerse · Dunia Belajar, Arena Juara**: Penyelarasan seluruh antarmuka publik, header, badge level, podium juara, Academy, Dunia Belajar 3D, Studio Konten CMS, Portal RBAC, kartu rapor cetak, service worker (`pintarverse-shell-v15`), serta manifest PWA.
- **Co-Op Arena Raid Boss Progresif (Lv.1–Lv.5) + Soal Acak Harian/Per Sesi**: Soal & urutan tantangan selalu diacak di setiap hari dan setiap sesi baru; mengalahkan 1 Boss otomatis membuka Boss berikutnya dengan HP lebih besar dan bobot pertanyaan makin menantang (`Pemula` → `Menengah` → `Mahir` → `Master` → `Grandmaster`).
- **Leveling Hingga Level 20 Supreme & 13 Medali/Stiker Baru**: Batas puncak naik dari Lv.15 ke **Level 20 (`Grandmaster PintarVerse`)** sambil mempertahankan tabungan **`XP Ditahan`**, ditambah **13 achievement baru** yang mencakup **Duel 1v1 Mabar**, **Co-Op Raid Boss**, **Check-In Harian 07.00 WIB**, **Misi Penyelamatan Materi**, dan **Multi-Mode Mastery**.
- **Perbaikan Bug & Reset Otomatis Check-In Harian (07.00 WIB)**: Status check-in harian kini persisten di server (`data/learning.json`) & *fallback* lokal terverifikasi sehingga tidak hilang setelah refresh, serta di-reset otomatis setiap pukul **07:00 WIB** hari berikutnya.
- **Akun Anak Aman: Logout, Wajib PIN & Reset PIN Orang Tua/Admin**:
  - Tombol **Keluar / Ganti Akun (Logout)** di profil dan bilah menu siswa agar anak tidak salah masuk ke akun teman atau membuat akun ganda.
  - **Peringatan sebelum Logout** jika akun belum mengatur PIN Login + penyimpanan PIN 4–6 digit yang langsung menyinkronkan profil anak.
  - **Panel Reset PIN & Tautan Masuk Sekali Klik** di **Portal Pantau Orang Tua (`/pantau`)** dan **Admin RBAC (`/admin`)** bila anak terlanjur logout sebelum membuat PIN atau lupa PIN.
- **Banner Tantangan Duel 1v1 & Mabar + Notifikasi Push HP**: Banner khusus & popup ajakan **Duel 1v1 Mabar** bareng teman sekolah maupun Bot Kiko, dilengkapi notifikasi langsung ke HP (pengingat buat PIN bagi akun tanpa PIN, Daily Check-In 07.00 WIB, Raid Boss baru, Event Minggu/Jum’at, dan Misi Harian).
- **Perbaikan Tata Letak Announcement Ticker (`FeatureAnnouncementTicker`)**: Merapikan kapsul marquee pengumuman (`UPDATE` / `BARU`) dengan padding simetris, sudut membulat serasi, dan efek *fade* halus di tepi kanan-kiri pada layar desktop maupun HP.

---

<p align="center"><img src="docs/readme/sections/03-gallery.svg" alt="Application gallery" width="100%" /></p>

## Tangkapan Layar Lengkap Aplikasi (Screenshots)

Seluruh layar di bawah ini diambil langsung dari aplikasi **PintarVerse** yang berjalan di port `3000`, bebas *horizontal overflow* di Laptop, iPad Landscape/Portrait, dan HP.

### 1. Onboarding & Banner Ticker Pembaruan

| Onboarding Desktop + Ticker Rapi | Onboarding Mobile + Ticker Rapi |
| :---: | :---: |
| ![Onboarding Ticker Desktop](docs/screenshots/13-onboarding-ticker-fixed.png) | ![Onboarding Ticker Mobile](docs/screenshots/13-onboarding-ticker-mobile.png) |

### 2. Tampilan Beranda Multi-Platform (Desktop, iPad & HP)

| Laptop / Desktop (`1440×900`) | iPad Landscape (`1024×768`) |
| :---: | :---: |
| ![Beranda Laptop Desktop](docs/screenshots/home-laptop.png) | ![Beranda iPad Landscape](docs/screenshots/home-ipad-landscape.png) |

| iPad Portrait (`768×1024`) | HP Mobile (`390×844`) |
| :---: | :---: |
| ![Beranda iPad Portrait](docs/screenshots/home-ipad-portrait.png) | ![Beranda HP](docs/screenshots/home-hp.png) |

### 3. Menu Siswa, Mode Duel 1v1, Co-Op Raid, Streak, Dunia 3D & Academy

| Profil 3D, Level 20, PIN & Logout | Podium Top 3 3D & Papan Peringkat |
| :---: | :---: |
| ![Profil Siswa 3D](docs/screenshots/01-arena-siswa-profil.png) | ![Podium Top 3 3D](docs/screenshots/02-podium-leaderboard-3d.png) |

| Character Studio 360° & Toko Koin | Sesi Quiz Interaktif & Peta Pos |
| :---: | :---: |
| ![Toko Avatar 3D](docs/screenshots/03-toko-avatar-3d.png) | ![Sesi Quiz Interaktif](docs/screenshots/04-sesi-quiz-interaktif.png) |

| Mode Duel 1v1 & Mabar Live | Co-Op Arena Live Quiz Raid Boss (Lv.1–5) |
| :---: | :---: |
| ![Duel 1v1 Mabar](docs/screenshots/08-duel-1v1-mabar.png) | ![Co-Op Live Raid Boss](docs/screenshots/09-coop-live-raid-boss.png) |

| Check-In 07.00 WIB, Rawat Pet & Season Pass | Dunia Belajar 3D (`/dunia`) |
| :---: | :---: |
| ![Hub Streak Check-In 07.00 WIB](docs/screenshots/10-engagement-checkin-achievements.png) | ![Dunia Belajar 3D](docs/screenshots/11-dunia-belajar-3d.png) |

| PintarVerse Academy (`/academy`) |
| :---: |
| ![PintarVerse Academy](docs/screenshots/12-pintarverse-academy.png) |

### 4. Portal Pantau Orang Tua, Reset PIN, Rapor PDF & Admin CMS

| Portal Pantau Orang Tua (`/pantau`) | Reset PIN Anak & Tautan Pemulihan Ortu |
| :---: | :---: |
| ![Portal Pantau Orang Tua](docs/screenshots/05-portal-orang-tua.png) | ![Reset PIN Orang Tua](docs/screenshots/05b-portal-ortu-reset-pin.png) |

| Pratinjau Laporan & Rapor PDF A4 | Studio Konten CMS & Bank Soal 6 Tipe (`/admin`) |
| :---: | :---: |
| ![Rapor PDF A4](docs/screenshots/06-laporan-rapor-pdf.png) | ![Admin Content Studio CMS](docs/screenshots/14-admin-content-studio-cms.png) |

| Manajemen Akses RBAC & Reset PIN Admin |
| :---: |
| ![Admin RBAC & Reset PIN](docs/screenshots/15-admin-reset-pin-rbac.png) |

---

<p align="center"><img src="docs/readme/sections/04-features.svg" alt="Features and architecture" width="100%" /></p>

## Fitur & Arsitektur Utama

### A. Platform Multi-Sekolah & Dual-Tier Terisolasi (`/`, `/dunia`)
- **Isolasi Jenjang Akademik (`sd-4` vs `smp-8`)**: Siswa Kelas 4 SD masuk ke Arena SD (14 Mapel ASAS), sementara Kelas 8 SMP masuk ke Arena Sains (40 Soal OSN IPA Provinsi + Video Penjelasan 3D Interaktif). Jenjang terkunci saat registrasi untuk menjaga keadilan papan peringkat.
- **Pemilih Kampus / Sekolah (`SCHOOL_TENANTS`)**: Siswa dapat memilih kampus/sekolahnya pada Bento HUD di Beranda.
- **Onboarding, PIN 4–6 Digit, Logout & Pemulihan Akun**: Siswa baru memilih jenjang, membuat username + PIN (`scryptSync`), dan mengikuti tur interaktif 6 langkah. Siswa dapat keluar/ganti akun kapan saja dengan pengaman PIN agar progres aman.

### B. Co-Op Raid Boss, Duel 1v1 Mabar & Mesin Quiz 4 Mode (`/matematika`, `/event-minggu`, `/misi-jumat`)
- **Co-Op Arena Raid Boss (`LiveRaidModal`)**: Soal selalu diacak per sesi & per hari; menaklukkan Boss 1 (`Penjaga Labirin Angka`) langsung membuka Boss 2 s/d Boss 5 dengan tingkat kesulitan soal yang semakin meningkat.
- **Duel 1v1 & Mabar Live (`MiniGameHubModal`)**: Buat Kode Room via WebSocket untuk mabar bareng teman atau berlatih cepat melawan Bot Kiko, lengkap dengan **Tebak Cepat 60s**, **Cocok Pasangan**, dan **Petualangan Mapel**.
- **PintarVerse Academy (`/academy`) & Dunia Belajar 3D (`/dunia`)**: Pusat materi konsep terstruktur, diagram visual, contoh soal langkah demi langkah, serta peta 6 pulau SD / 5 zona SMP berbasis Three.js.
- **Event Spesial Minggu (`06:00–17:00 WIB`) & Misi Mystery Drop Jum’at (`00:00–23:59 WIB`)**.

### C. Check-In 07.00 WIB, Level 20, 51+ Medali & Notifikasi Push HP
- **Daily Check-In Reset 07.00 WIB (`EngagementHubModal`)**: Siklus check-in 7 hari beruntun tersinkronisasi aman ke server dengan reset deterministik pukul **07:00 WIB**.
- **Level 1–20 + `XP Ditahan` (`bankedOverflowXp`)**: Progres adil `1× per mapel/modul` hingga **Level 20 (`Grandmaster PintarVerse`)**.
- **51+ Medali & Lencana (`achievements.ts`)**: Termasuk 13 lencana baru untuk Check-In Beruntun, Penakluk Raid Boss, Juara Duel 1v1, dan Misi Penyelamatan Materi.
- **Push Notification HP (`pushNotifications.ts`)**: Notifikasi ke HP siswa yang belum membuat PIN, pengingat Daily Check-In, Raid Boss baru, Event Mingguan, dan Duel 1v1.

### D. Avatar 3D Roblox R15 Putra/Putri, Studio 360° & Podium Juara
- **Three.js Avatar & PET 3D (`CoinShopModal`, `RobloxAvatar3D`)**: Mode Putra/Putri, 82 item berbayar + 54 item gratis, **Water Phoenix**, **Naga Api**, **Singa Emas**, kontrol putar 360°, serta diskon level Event Minggu.
- **Podium Top 3 3D (`RobloxPodium3D`)**: Pedestal juara #1–#3 dengan sorotan panggung VIP & kartu bagikan prestasi (`RankShare3DModal`).

### E. Portal RBAC 3 Peran (`/pantau`, `/guru`, `/admin`), Reset PIN & Rapor PDF A4
- **Autentikasi RBAC (`server/rbac.ts`, `server/portalRoutes.ts`)**: Token sesi HMAC-SHA256 di memori JS + Google SSO (Firebase ID Token) untuk **Orang Tua**, **Guru**, dan **Admin**.
- **Reset PIN & Tautan Masuk Sekali Klik (`POST /api/portal/students/:id/reset-pin`)**: Orang Tua dan Admin dapat menyetel ulang PIN anak/siswa atau membuat tautan pemulihan instan (`/?masuk=...&token=...`).
- **Studio Konten CMS (`AdminContentStudioView`) & Generator Rapor PDF A4 (`ParentStudentReportModal`)**: Editor materi/bank soal 6 tipe dengan *dry-run* CSV/JSON, grafik tren SVG, diagnosa kisi-kisi, dan cetak PDF A4.

---

<p align="center"><img src="docs/readme/sections/05-curriculum.svg" alt="Academic content" width="100%" /></p>

## Daftar Mata Pelajaran (14 Mapel SD + 4 Modul OSN IPA SMP)

### Kelas 4 SD (14 Mapel ASAS)

| No | Mata Pelajaran | Kategori | Rute Langsung | Fokus Materi |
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

### Kelas 8 SMP · Arena Sains (4 Modul / 40 Soal OSN IPA Provinsi)

| Modul | Judul Modul | Rute Langsung | Cakupan Soal & Video 3D |
|---:|---|---:|---|
| 1 | Biologi Sel, Fisiologi & Genetika | `/smp8-biologi-sel` | No. 1–10 (Kloroplas Daun, Termoregulasi, Osmosis, Nefron, Dihibrid) |
| 2 | Klasifikasi, DNA & Bioteknologi | `/smp8-ekologi-biotek` | No. 11–20 (Pteridophyta, Transgenik, PCR DNA, Forensik, Fermentasi) |
| 3 | Mekanika, Fluida & Kalor | `/smp8-mekanika-fluida` | No. 21–30 (Angka Penting, Asas Black, Grafik v–t, Pascal, Bandul, Bidang Miring) |
| 4 | Optik, Listrik, Induksi & Antariksa | `/smp8-listrik-optik-antariksa` | No. 31–40 (Pemuaian, Bunyi, Sentripetal, Rotasi Bumi, Lup, Faraday, Parabola) |

---

<p align="center"><img src="docs/readme/sections/06-structure.svg" alt="Project structure" width="100%" /></p>

## Struktur Proyek

```text
├── app/src/main/res/                  # Paket Android Launcher Resmi
├── data/                              # Persistensi JSON & CSV atomik
├── docs/screenshots/                  # Galeri tangkapan layar lengkap PintarVerse
├── public/                            # Aset Web, PWA Manifest & sw.js (pintarverse-shell-v15)
├── server/
│   ├── atomicFs.ts                    # Penulisan atomik temp-file + rename
│   ├── rbac.ts & portalRoutes.ts      # Autentikasi & endpoint RBAC Parent/Teacher/Admin
│   ├── cmsValidation.ts               # Validasi bank soal 6 tipe & dry-run impor
│   └── usernameSync.ts                # Auto-sync CSV/JSON, normalisasi XP/Koin & tombstone
├── src/
│   ├── components/
│   │   ├── StudentArena.tsx           # Lobi utama PintarVerse, Bento HUD, Logout & Hub 5 Tab
│   │   ├── FeatureAnnouncementTicker.tsx # Banner pengumuman marquee responsif
│   │   ├── LiveRaidModal.tsx          # Co-Op Arena Raid Boss Lv.1–5 + pengacakan soal harian
│   │   ├── MiniGameHubModal.tsx       # Duel 1v1 Mabar, Tebak Cepat & Cocok Pasangan
│   │   ├── EngagementHubModal.tsx     # Daily Check-In (Reset 07.00 WIB), Rawat Pet & Season Pass
│   │   ├── SukmaWorld3D.tsx           # Peta Dunia Belajar 3D (6 Pulau SD / 5 Zona SMP)
│   │   ├── SukmaAcademy.tsx           # PintarVerse Academy (Materi & Contoh Soal)
│   │   ├── QuizSession.tsx            # Mesin quiz 4 mode, timer, video 3D & pembahasan
│   │   ├── RobloxAvatar3D.tsx         # Renderer Avatar & PET 3D
│   │   ├── RobloxPodium3D.tsx         # Panggung Podium Top 3 3D + VIP Joget Langka
│   │   ├── CoinShopModal.tsx          # Character Studio 360° & Toko Koin
│   │   └── portal/                    # Portal Orang Tua, Guru, Admin Content Studio & Reset PIN
│   ├── data/                          # 14 Mapel SD, smp8Science, shopCatalog, raid & event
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

<p align="center"><img src="docs/readme/sections/07-api.svg" alt="Server API" width="100%" /></p>

## Endpoint API Server

Server backend (`server.ts`) berjalan di port `3000` dengan Express + WebSocket (`/ws`):

- `GET /api/config` & `POST /api/config` — Pengaturan target KKM, pesan penyemangat, & jadwal ujian.
- `GET /api/students`, `POST /api/students`, `POST /api/students/sync-username`, `POST /api/students/:id/grade` — Daftar siswa publik, onboarding jenjang, sinkronisasi lintas perangkat & PIN login.
- `POST /api/students/:id/recovery-pin` — Setel/perbarui PIN Login 4–6 digit (`scryptSync`) dari akun siswa.
- `POST /api/portal/students/:id/reset-pin` — Reset PIN siswa atau buat tautan pemulihan sekali klik oleh Orang Tua/Admin.
- `POST /api/students/:id/shop/buy` & `POST /api/students/:id/shop/equip` — Transaksi & kustomisasi avatar/PET 3D.
- `GET /api/students/:id/engagement`, `POST /api/students/:id/checkin` & `POST /api/students/:id/engagement/sync` — Check-In Harian (reset 07.00 WIB), progres Raid Boss & duel.
- `POST /api/results` — Simpan hasil quiz dengan XP adil `1×/Mapel`, anti *double-coin*, & siaran WebSocket *live activity*.
- `GET /api/cms/public` & `/api/portal/*` — API RBAC Orang Tua, Guru, dan Admin Content Studio (impor/ekspor CSV/JSON & audit log).

---

<p align="center"><img src="docs/readme/sections/08-development.svg" alt="Development guide" width="100%" /></p>

## Instalasi, Build & Push ke GitHub

### Menjalankan Secara Lokal
```bash
npm install
npm run sync:students   # Opsional: sinkronisasi & normalisasi ulang data CSV/JSON siswa
npm run dev             # Menjalankan Express + Vite di http://localhost:3000
```

### Build Produksi & Cek Kualitas Kode
```bash
npm run lint
npm run build
npm run start
```

### Push ke GitHub via `GITHUB_TOKEN`
1. Buat **Personal Access Token (PAT)** GitHub (`Contents: Read and write` untuk repositori tujuan).
2. Jalankan perintah berikut tanpa menyimpan token di dalam file repositori:
```bash
GITHUB_TOKEN=your_github_pat_here npm run push:github
```

---

## Riwayat Versi

Lihat catatan perubahan selengkapnya pada file [`CHANGELOG.md`](./CHANGELOG.md) dan [`docs/implementation/CHANGELOG.md`](./docs/implementation/CHANGELOG.md).

---

## Lisensi

Status lisensi repository saat ini **belum ditetapkan**: pemeriksaan branch `main` tidak menemukan file `LICENSE` atau `LICENSE.md`, dan metadata GitHub juga belum mencatat lisensi. File lisensi tidak ditambahkan secara otomatis agar ketentuan hak cipta tidak salah diterapkan. Bagian ini akan diselaraskan setelah lisensi proyek dikonfirmasi.

---

<p align="center">
  <sub>README dirawat mengikuti standar <a href="./docs/README_MAINTENANCE.md">README Maintenance</a> dan template <a href="./docs/templates/README_TEMPLATE.md">README Template</a>.</sub>
</p>
