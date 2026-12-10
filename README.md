<p align="center">
  <img src="docs/branding/readme/pintarverse-header.svg" alt="PintarVerse — The Learning Adventure" width="100%" />
</p>

<p align="center">
  <strong>LEARN · PLAY · EXPLORE · ACHIEVE</strong><br />
  <em>Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!</em>
</p>

<p align="center">
  <a href="https://arena-sukma4.ai.studio/"><strong>🌐 Website (domain lama — sedang dalam proses pembaruan)</strong></a>
  ·
  <a href="https://github.com/itsmeferry/PintarVerse"><strong>💻 Source Code</strong></a>
</p>

**PintarVerse** adalah platform petualangan edukasi interaktif yang menggabungkan pembelajaran, kuis, dunia 3D, avatar, misi, event, dan pemantauan progres. Platform ini mendukung dua jalur pengalaman belajar: **ARENA SUKMA untuk Kelas 4 SD** dan **ARENA SAINS untuk Kelas 8 SMP**.

> **Catatan rebranding:** PintarVerse merupakan nama baru dari proyek yang sebelumnya dikenal sebagai **Arena-Sukma4C**. Rebranding dilakukan agar identitas aplikasi selaras dengan nama dan arah brand website. Selama proses transisi, website masih dapat diakses melalui domain lama: [arena-sukma4.ai.studio](https://arena-sukma4.ai.studio/).

---

## Daftar Isi

1. [Tangkapan Layar Aplikasi (Screenshots)](#tangkapan-layar-aplikasi-screenshots)
2. [Fitur & Fungsi Utama Aplikasi](#fitur--fungsi-utama-aplikasi)
   - [A. Platform Dual-Tier (SD Kelas 4 vs SMP Kelas 8), SUKMA World 3D & Onboarding](#a-platform-dual-tier-sd-kelas-4-vs-smp-kelas-8-sukma-world-3d--onboarding)
   - [B. SUKMA Academy, Mesin Quiz 4 Mode, Video 3D & Event Mingguan](#b-sukma-academy-mesin-quiz-4-mode-video-3d--event-mingguan)
   - [C. Avatar 3D, Toko Koin, Water Phoenix Pet, Diskon Level & Hierarki Item](#c-avatar-3d-toko-koin-water-phoenix-pet-diskon-level--hierarki-item)
   - [D. Podium Top 3 & Papan Peringkat Adil](#d-podium-top-3--papan-peringkat-adil)
   - [E. Sistem Leveling 15 Tingkat, Koin Misi & Kompensasi Server](#e-sistem-leveling-15-tingkat-koin-misi--kompensasi-server)
   - [F. Portal Pantau Orang Tua (/pantau), Studio Konten CMS & Generator PDF Rapor](#f-portal-pantau-orang-tua-pantau-studio-konten-cms--generator-pdf-rapor)
   - [G. Auto-Sync CSV/JSON, Cloud Firestore v2 & PWA](#g-auto-sync-csvjson-cloud-firestore-v2--pwa)
3. [Daftar Mata Pelajaran (14 Mapel SD + 4 Modul OSN IPA SMP)](#daftar-mata-pelajaran-14-mapel-sd--4-modul-osn-ipa-smp)
4. [Struktur Proyek & Paket Ikon Launcher](#struktur-proyek--paket-ikon-launcher)
5. [Arsitektur & Endpoint API Server](#arsitektur--endpoint-api-server)
6. [Instalasi, Konfigurasi Secret & Push ke GitHub](#instalasi-konfigurasi-secret--push-ke-github)
7. [Riwayat Versi](#riwayat-versi)

---

<p align="center"><img src="docs/branding/readme/section-01-screenshots.svg" alt="01 — App Preview" width="100%" /></p>

## Tangkapan Layar Aplikasi (Screenshots)

### Tampilan Home Multi-Platform Terbaru (`v.0.11.5-Release`)

Seluruh tampilan Beranda telah diuji dan dioptimalkan dengan *horizontal overflow* `0px` di **Laptop/PC (`1440×900`)**, **iPad Landscape (`1024×768`)**, **iPad Portrait (`768×1024`)**, **Foldable Unfolded (`840×674`)**, **Foldable Cover (`344×882`)**, dan **HP (`390×844`)** — menampilkan avatar 3D di tengah pelataran batu kastil, panel **Misi Harian** ringkas, dan dock **5 Menu Utama** dengan highlight khusus tombol **Hadiah Utama**.

| Laptop / Desktop (`1440×900`) | Desktop Bottom 5-Menu Dock |
| :---: | :---: |
| ![Beranda Laptop Desktop](docs/screenshots/home-laptop.png) | ![Dock Menu Bawah Desktop](docs/screenshots/desktop-bottom-dock.png) |

| iPad Landscape (`1024×768`) | iPad Portrait (`768×1024`) |
| :---: | :---: |
| ![Beranda iPad Landscape](docs/screenshots/home-ipad-landscape.png) | ![Beranda iPad Portrait](docs/screenshots/home-ipad-portrait.png) |

| Foldable Unfolded (`840×674`) | Foldable Cover (`344×882`) | HP (`390×844`) |
| :---: | :---: | :---: |
| ![Beranda Foldable Terbuka](docs/screenshots/home-foldable-unfolded.png) | ![Beranda Foldable Cover](docs/screenshots/home-foldable-cover.png) | ![Beranda HP](docs/screenshots/home-hp.png) |

### 1. Arena Belajar & Profil 3D Siswa (`/`)
Menampilkan kartu profil pribadi siswa lengkap dengan karakter 3D interaktif, progres level XP (serta `XP Ditahan` pasca-Lv.15), jumlah koin, emblem `SUKMA Official`, serta jadwal ujian harian atau jalur modul OSN IPA SMP.

![Arena Siswa dan Profil 3D](docs/screenshots/01-arena-siswa-profil.png)

### 2. Podium Top 3 3D & Papan Peringkat Gabungan / Per Mapel
Podium juara 3 besar dengan proporsi tangga & skala avatar yang rapi, efek pencahayaan VIP (khusus saat juara mengenakan *Joget Langka*), karakter & PET pendamping 3D di atas pedestal, peringkat badge `#1` `#2` `#3`, dan daftar peringkat lengkap di bawahnya.

![Podium Top 3 3D dan Papan Peringkat](docs/screenshots/02-podium-leaderboard-3d.png)

### 3. Toko Avatar 3D & Kustomisasi Item (`CoinShopModal`)
Siswa menukarkan koin hasil belajar untuk membuka topi/rambut, kacamata, ekspresi wajah, 5 seragam SUKMA, celana, sayap/ransel, latar panggung, PET (termasuk **Water Phoenix Pet** bertema gelombang air, **Singa Emas Minggu Berkah**, dan PET berkaki empat yang menapak lantai), emote joget, serta bingkai profil.

![Toko Avatar 3D dan Kustomisasi](docs/screenshots/03-toko-avatar-3d.png)

### 4. Sesi Quiz Interaktif & Pembahasan Langkah demi Langkah (`/matematika`)
Tampilan pengerjaan soal per pos (`Pos 1`–`Pos 4 Boss`) maupun `Paket Komplit` lengkap dengan penghitung waktu, progres soal, indikator kombo jawaban benar berturut-turut, video animasi 3D interaktif untuk modul SMP, dan status keadilan XP (`1×/Mapel`).

![Sesi Quiz Interaktif](docs/screenshots/04-sesi-quiz-interaktif.png)

### 5. Portal Pantau Orang Tua (`/pantau`)
Dasbor terpisah khusus orang tua/wali untuk memantau progres tiap anak, mengedit username, mengunci perangkat anak, mengatur target KKM & kunci jadwal harian H-1, mengelola konten di SUKMA Content Studio CMS, melakukan backup/restore `.json`/`.csv`, dan menyinkronkan data ke Cloud Firestore.

![Portal Pantau Orang Tua](docs/screenshots/05-portal-orang-tua.png)

### 6. Pembuat Laporan & Rapor PDF Siswa (`ParentStudentReportModal`)
Modal pratinjau laporan yang dapat difilter berdasarkan anak dan mata pelajaran, dilengkapi tombol **Cetak / Simpan PDF** dan **Unduh Rapor (.html)**.

![Modal Pratinjau Laporan PDF Rapor](docs/screenshots/06-laporan-rapor-pdf.png)

### 7. Dokumen Rapor Siap Cetak A4 (Grafik Tren SVG + Tabel Capaian + Riwayat Lengkap)
Tampilan dokumen rapor formal yang tetap cerah dan tajam saat dicetak maupun disimpan sebagai PDF, memuat profil level siswa, 4 KPI utama, grafik tren nilai kronologis vs garis target KKM, tabel rekap per mapel, diagnosa materi kisi-kisi, dan tabel riwayat lengkap tanpa terpotong.

![Dokumen Rapor A4 Lengkap](docs/screenshots/07-dokumen-rapor-a4-lengkap.png)

---

<p align="center"><img src="docs/branding/readme/section-02-features.svg" alt="02 — Core Features" width="100%" /></p>

## Fitur & Fungsi Utama Aplikasi

<p align="center"><img src="docs/branding/readme/section-03-learning.svg" alt="03 — Learning Worlds" width="100%" /></p>

### A. Platform Dual-Tier (SD Kelas 4 vs SMP Kelas 8), SUKMA World 3D, PIN & Onboarding (`/`, `/dunia`)
- **Isolasi Jenjang Akademik (`gradeId` & `gradeLocked`)**: Siswa Kelas 4 SD masuk ke **ARENA SUKMA**, sementara siswa Kelas 8 SMP masuk ke **ARENA SAINS**. Pendaftar baru wajib memilih jenjangnya pada Langkah 1 di `OnboardingFlow` dan terkunci pada jenjang tersebut agar pengalaman dan leaderboard tetap adil.
- **Username, PIN Login 4–6 Digit & Tur Interaktif 6 Langkah**: Siswa baru membuat username + PIN login 4–6 digit (`scryptSync`) pada Langkah 2 dan menyelesaikan tur panduan interaktif, sementara akun lama tanpa PIN diarahkan membuat PIN login saat kembali masuk.
- **Lobi Beranda Grounded 3D & 5-Menu Dock**: Karakter 3D berdiri menapak di pelataran kastil dengan panel **Misi Harian** di sisi kanan, **Hub 5 Tab** (*Mapel & Jadwal*, *Misi Harian*, *Event Aktif*, *Event Selesai*, *Peringkat & Lencana*), dan **5 Menu Dock** (*Beranda*, *Mini Game*, *Hadiah Utama*, *Studio & Shop*, *Leaderboard*) serta menu **Panduan** di dalam **Pengaturan**.
- **SUKMA World 3D (`/dunia`)**: Dunia petualangan 3D berbasis Three.js berisi **6 pulau tematik SD** dan **5 zona laboratorium/kosmos SMP**, lengkap dengan fallback aman non-WebGL.
- **Live Activity Corner Card (`LiveActivityTicker`)**: Notifikasi ringkas terdeduplikasi (`localStorage`) di pojok kanan atas yang hanya muncul 1× saat ada aktivitas baru melalui WebSocket.

<p align="center"><img src="docs/branding/readme/section-08-academy.svg" alt="08 — Academy & Quiz" width="100%" /></p>

### B. SUKMA Academy, Mesin Quiz 4 Mode, Video 3D & Event Mingguan (`/academy`, `/mapel`, `/event-minggu`, `/misi-jumat`)
- **SUKMA Academy (`/academy`)**: Pusat materi konsep terstruktur per jenjang (`SD 4` & `SMP 8`) lengkap dengan ringkasan poin penting, diagram visual SVG, contoh soal langkah demi langkah, penanda ketuntasan topik, dan tombol langsung menuju mode latihan.
- **40 Soal Prediksi OSN IPA SMP + Video Animasi 3D Interaktif (`InteractiveVideoExplanationModal`)**:
  - 40 soal OSN IPA Provinsi dibagi menjadi **4 Modul Berurutan** tanpa kunci tanggal harian: menyelesaikan Modul 1 langsung membuka Modul 2 dst.
  - Setiap selesai menjawab soal SMP (benar atau salah), muncul **pop-up Video Penjelasan Animasi 3D Interaktif** (40 scene simulasi fisika/biologi/kimia lengkap dengan kontrol Putar/Jeda, Ulangi, narasi suara Bahasa Indonesia, dan tombol tutup sewaktu-waktu).
- **4 Mode Tantangan Arena Ujian (`QuizSession`)**: Mendukung **Practice Mode**, **Challenge Mode**, **Exam Simulation** (simulasi berwaktu + navigasi nomor & flag ragu-ragu), serta **Boss Challenge**.
- **Misi Mystery Drop Hari Jum’at (`/misi-jumat`) & Event Spesial Minggu (`/event-minggu`)**: Tersedia setiap Jum’at (`00:00–23:59 WIB`) dan Minggu (`06:00–17:00 WIB`) lengkap dengan arsip **Event Selesai** (`FinishedEventsSection`) dan **Pusat Prestasi & Hadiah 4 Tab** (`RewardsGiftModal`).

<p align="center"><img src="docs/branding/readme/section-04-avatar.svg" alt="04 — Avatar & Rewards" width="100%" /></p>

### C. Avatar 3D Roblox R15 Putra/Putri, Studio 360°, Water Phoenix Pet & Diskon Level
Dirender menggunakan **Three.js** dengan optimasi perangkat sentuh, Foldable & iPad:
- **Mode Putra (Cowok) & Putri (Cewek)**: Pilihan gaya tubuh, rok 3D, rambut berlapis, ekspresi wajah `512×512`, gaun/jaket, sayap kupu-kupu, serta 82 item katalog berbayar & 54 opsi gratis.
- **Character Studio 360° (`CoinShopModal`)**: Kontrol zoom (`0.78×–1.45×`), putar otomatis `360°`, pratinjau kombinasi multi-slot sebelum menyimpan, konfirmasi pembelian eksplisit, dan riwayat belanja.
- **Water Phoenix Pet & Singa Emas**: Efek partikel rarity (`common`, `special`, `exclusive`, `rare`), PET berkaki empat menapak lantai, PET terbang di sisi avatar, serta **5 Seragam Resmi `SUKMA Official`**.

<p align="center"><img src="docs/branding/readme/section-09-leaderboard.svg" alt="09 — Leaderboard" width="100%" /></p>

### D. Podium Top 3 & Papan Peringkat Adil
- **Podium 3D Top 3 (`RobloxPodium3D`)**: Pedestal juara #1, #2, dan #3 berproporsi rapi dengan fallback podium 2.5D apabila WebGL dibatasi.
- **Joget Langka VIP Stage (`emote_viral_hop`)**: Sorotan kerucut VIP, cincin emas prismatik berputar, halo juara, dan lencana VIP.
- **Peringkat Gabungan & Per Mapel (`SubjectLeaderboard`)**: Terisolasi per jenjang (`sd-4` vs `smp-8`).

<p align="center"><img src="docs/branding/readme/section-05-progression.svg" alt="05 — Progression" width="100%" /></p>

### E. Sistem Leveling 15 Tingkat, Banked Overflow XP & Koin Misi
- **Aturan XP Adil (`1× per Mapel/Modul`) + XP Ditahan Pasca-Lv.15**: Tambahan XP hanya diberikan pada penyelesaian sah pertama; setelah mencapai puncak **Level 15** (`11.000 XP`), XP tetap ditambahkan dan dicatat sebagai **`XP Ditahan` (`bankedOverflowXp`)** tanpa naik level.
- **Klaim Misi Harian/Mingguan & Kompensasi Server**: Seluruh hadiah tersimpan permanen di `data/learning.json` dan Cloud Firestore `/learning/{studentId}`.

<p align="center"><img src="docs/branding/readme/section-06-family.svg" alt="06 — Family & Content" width="100%" /></p>

### F. Portal RBAC 3 Peran (`/pantau`, `/guru`, `/admin`), Content Studio CMS & PDF Rapor
- **3 Peran Terpisah (`server/rbac.ts` + `server/portalRoutes.ts`)**: Autentikasi aman memakai Google Login (Firebase ID Token) maupun kata sandi `scryptSync` untuk **Orang Tua**, **Guru**, dan **Admin Content Studio** lengkap dengan dry-run impor/ekspor CSV/JSON.
- **Laporan & Rapor PDF Siswa (`ParentStudentReportModal`)**: Pratinjau siap cetak **A4 Portrait**, grafik tren SVG, rekap mapel SD/SMP, diagnosa kisi-kisi, serta ekspor **Cetak / Simpan PDF** dan **Unduh Rapor (.html)**.

<p align="center"><img src="docs/branding/readme/section-10-platform.svg" alt="10 — Platform & Sync" width="100%" /></p>

### G. Penyimpanan Atomik, Auto-Sync CSV/JSON, Cloud Firestore v2 & PWA
- **Startup Auto-Sync & Penulisan Atomik (`server/usernameSync.ts`, `server/atomicFs.ts`)**: Menyinkronkan data CSV/JSON secara atomik di startup server.
- **Cloud Firestore v2 (`firebaseClient.ts` + `firestore.rules`)**: Partial update (`batch.update` / `updateDoc`), query limit terukur, serta cache peran per UID.
- **PWA & Launcher Transparan (`public/sw.js`)**: Dukungan instalasi layar depan, mode gelap/terang, dan cache offline.

---

## Daftar Mata Pelajaran (14 Mapel SD + 4 Modul OSN IPA SMP)

### Kelas 4 SD · ARENA SUKMA (14 Mapel ASAS)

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

### Kelas 8 SMP · ARENA SAINS (4 Modul Berurutan / 40 Soal OSN IPA Provinsi)

| Modul | Judul Modul | Rute Langsung | Cakupan Soal & Video 3D |
|---:|---|---:|---|
| 1 | Biologi Sel, Fisiologi & Genetika | `/smp8-biologi-sel` | No. 1–10 (Kloroplas Daun, Termoregulasi, Osmosis, Nefron, Dihibrid) |
| 2 | Klasifikasi, DNA & Bioteknologi | `/smp8-ekologi-biotek` | No. 11–20 (Pteridophyta, Transgenik, PCR DNA, Forensik, Fermentasi) |
| 3 | Mekanika, Fluida & Kalor | `/smp8-mekanika-fluida` | No. 21–30 (Angka Penting, Asas Black, Grafik v–t, Pascal, Bandul, Bidang Miring) |
| 4 | Optik, Listrik, Induksi & Antariksa | `/smp8-listrik-optik-antariksa` | No. 31–40 (Pemuaian, Bunyi, Sentripetal, Rotasi Bumi, Lup, Faraday, Parabola) |

---

<p align="center"><img src="docs/branding/readme/section-07-technology.svg" alt="07 — Technology" width="100%" /></p>

## Struktur Proyek & Paket Ikon Launcher

```text
├── app/src/main/res/                  # Paket Android Launcher Resmi (Puzzle Transparan)
├── data/                              # Persistensi JSON & CSV (students, results, learning, cms, config, deleted-students)
├── public/                            # Aset Web & PWA Launcher + sw.js (arena-sukma-shell-v9)
├── server/
│   └── usernameSync.ts                # Auto-sync CSV/JSON, normalisasi XP/Koin Misi, kompensasi & tombstone
├── src/
│   ├── components/
│   │   ├── StudentArena.tsx           # Lobi & profil siswa SD/SMP + modal kompensasi
│   │   ├── InteractiveVideoExplanationModal.tsx # 40 Scene Video Penjelasan 3D OSN IPA SMP
│   │   ├── FridayDropMarquee.tsx      # Banner Misi Mystery Drop Jum’at
│   │   ├── SukmaWorld3D.tsx           # Peta Dunia 3D (6 Pulau SD / 5 Zona SMP)
│   │   ├── SukmaAcademy.tsx           # Pusat Materi Konsep SD & SMP
│   │   ├── QuizSession.tsx            # Mesin quiz 4 mode, timer, pembahasan & selebrasi
│   │   ├── RobloxAvatar3D.tsx         # Renderer Avatar & PET 3D (Water Phoenix, Golden Lion, dll.)
│   │   ├── RobloxPodium3D.tsx         # Panggung Podium Top 3 3D + VIP Joget Langka
│   │   ├── CoinShopModal.tsx          # Toko kustomisasi item & PET + diskon Event Minggu
│   │   ├── ParentHub.tsx              # Portal Pemantauan Orang Tua (/pantau)
│   │   ├── ContentStudioModal.tsx     # Studio Konten CMS guru/orang tua
│   │   └── ParentStudentReportModal.tsx # Generator Laporan & Rapor PDF/HTML A4
│   ├── data/                          # 14 Mapel SD, smp8Science.ts, fridayDrop.ts, sundayEvent.ts, shopCatalog.ts
│   ├── services/firebaseClient.ts     # Integrasi Firebase Auth & Cloud Firestore v2 (partial update)
│   └── utils/                         # Leveling 15 tingkat, quests.ts, pencapaian, suara & helper
├── scripts/
│   ├── sync-students.ts               # Skrip CLI sinkronisasi CSV & normalisasi data
│   └── push-github.mjs                # Skrip CLI push aman ke GitHub via GITHUB_TOKEN
├── server.ts                          # Backend Express + Vite + WebSocket /ws
├── daftar-siswa-xp-koin.md            # Rekap XP, Saldo Koin & Lencana Siswa Terbaru
├── CHANGELOG.md                       # Catatan versi mulai v.0.01-Beta-Release s/d v.0.8.0-Release
└── README.md                          # Dokumentasi utama
```

---

## Arsitektur & Endpoint API Server

Server backend (`server.ts`) berjalan di port `3000` dengan Express + WebSocket (`/ws`) serta persistensi JSON atomik (`data/students.json`, `data/results.json`, `data/learning.json`, `data/cms.json`, `data/config.json`, `data/deleted-students.json`):

- `GET /api/config` & `POST /api/config` — Memuat dan memperbarui konfigurasi orang tua (KKM, pesan penyemangat, jadwal harian).
- `GET /api/students` & `GET /api/parent/students` — Daftar siswa publik serta daftar lengkap dengan `lockToken` untuk Portal Orang Tua.
- `POST /api/students`, `POST /api/students/sync-username` & `POST /api/students/:id/grade` — Pendaftaran, pemilihan/kunci jenjang (`sd-4` / `smp-8`), dan sinkronisasi passport lintas domain.
- `POST /api/students/:id/shop/buy` & `POST /api/students/:id/shop/equip` — Transaksi pembelian (termasuk diskon level Event Minggu) dan pemasangan item avatar/PET 3D.
- `DELETE /api/students/:id` — Penghapusan permanen siswa beserta pencatatan *tombstone* anti-zombi.
- `GET /api/learning/state`, `POST /api/academy/progress` & `POST /api/students/:id/quests/claim` — Status & penyimpanan topik SUKMA Academy serta klaim hadiah koin misi harian/mingguan dan kompensasi.
- `POST /api/results` — Simpan hasil quiz dengan perhitungan keadilan XP 1×/Mapel, anti double-coin, pembukaan otomatis hadiah Event Minggu & Misi Jum’at, serta siaran WebSocket ke Live Activity Card.
- `GET /api/sunday-event/status` & `GET /api/friday-drop/status` — Status jendela waktu WIB Event Minggu (`06:00–17:00 WIB`) & Misi Mystery Drop Jum’at (`00:00–23:59 WIB`).
- `GET /api/cms/public` & `POST /api/cms/save` — Memuat & menyimpan materi, soal kustom, dan jadwal ujian dari Studio Konten CMS.
- `GET /api/students/:id/passport` & `POST /api/sync/cloud-merge` — Sinkronisasi passport siswa & penggabungan data Cloud Firestore ↔ Server.
- `GET /api/parent/backup`, `POST /api/parent/restore` & `POST /api/parent/sync-csv` — Ekspor, pemulihan `.json`, dan pemicu normalisasi CSV/backup di server.

---

## Instalasi, Konfigurasi Secret & Push ke GitHub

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

### Mengisi Secret `GITHUB_TOKEN` & Push ke GitHub
1. Buat **Personal Access Token (PAT)** di GitHub (`Settings` → `Developer settings` → `Personal access tokens` dengan akses **repo** / **Contents: Read and write** untuk `itsmeferry/PintarVerse`).
2. Di **Google AI Studio**, buka panel **Secrets**, tambahkan `GITHUB_TOKEN`, lalu jalankan `npm run push:github`.

---

## Lisensi & Hak Cipta

**Proprietary License — All Rights Reserved**

Copyright (c) 2026 **itsmefsw**.

PintarVerse merupakan proyek proprietary. Akses publik ke repository ini tidak memberikan izin untuk menyalin, menggunakan, memodifikasi, menjual, mendistribusikan, atau membuat karya turunan dari materi proyek tanpa persetujuan tertulis terlebih dahulu dari pemegang hak cipta.

Komponen, library, aset, dan dependensi pihak ketiga tetap mengikuti lisensi serta ketentuan masing-masing pemiliknya.

Baca ketentuan lengkap pada file [LICENSE](./LICENSE).

## Riwayat Versi

Lihat catatan perubahan selengkapnya sejak rilis awal **`v.0.01-Beta-Release`** hingga **`v.0.11.5-Release`** pada file [`CHANGELOG.md`](./CHANGELOG.md) maupun [`docs/implementation/CHANGELOG.md`](./docs/implementation/CHANGELOG.md).
