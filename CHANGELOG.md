# Changelog · PintarVerse

Seluruh catatan pembaruan, perbaikan bug, dan penambahan fitur pada aplikasi **PintarVerse · Dunia Belajar, Arena Juara** (Kelas 4 SD &amp; Kelas 8 SMP · Arena Sains OSN IPA) dicatat secara kronologis pada dokumen ini.

---

## [v.1.2.1-PintarVerse] — 2026-12-11

### Added & Fixed
- **Notifikasi Swipe-to-Dismiss 1-per-1 & Hapus Semua (`GameLobbyChrome.tsx`, `LiveActivityTicker.tsx`)**:
  - Menambahkan gestur geser kanan/kiri (*horizontal swipe* `>= 62px`) dan tombol `×` untuk menghapus notifikasi satu per satu, tombol **`Hapus Semua`**, tombol **`Tampilkan Ulang`**, serta persistensi status notifikasi terhapus per siswa dan siklus `07.00 WIB`.
  - Menambahkan kartu notifikasi prioritas **Hadiah Koin Belum Diklaim** serta memindahkan floating toast `LiveActivityTicker` ke kanan bawah agar tidak menutupi popover notifikasi.
- **Perbaikan Bug Reset-ke-0 & Sistem Evolusi 5 Tingkat Nyata Rawat 3D PET (`engagementCatalog.ts`, `server/engagement.ts`, `server.ts`, `robloxAvatarBuilder.ts`, `EngagementHubModal.tsx`, `RobloxAvatar3D.tsx`, `StudentArena.tsx`, `GameLobbyStage.tsx`, `StudentPersonalProfile.tsx`, `CoinShopModal.tsx`)**:
  - Memperbaiki sinkronisasi server & *defensive merge* klien `petCareByPetId` agar level dan XP PET tetap persisten setelah halaman di-refresh.
  - Menerapkan **5 Tahap Evolusi Visual 3D Signifikan**: `Lv.1 Tunas Sahabat` → `Lv.2 Bangkit Berkalung` → `Lv.3 Penjaga Bersayap` → `Lv.4 Penjaga Kerajaan` → `Lv.5 Mythic Apex MAX` (pertumbuhan ukuran hingga +34%, kalung & permata dada, sayap kristal & cincin aura emas, mahkota Maharaja 5 paku, halo ganda, dan 6 permata orbit).
  - Menetapkan batas maksimal upgrade (`700 XP`), batas makan harian (`10/10` reset pukul `07.00 WIB`), aksi **`Elus Gratis (+15 XP)`**, serta merapikan kontrol Zoom/360° `RobloxAvatar3D` agar tidak bertabrakan dengan badge bingkai.
- **Hub Klaim Hadiah Koin Jelas di Beranda (`StudentArena.tsx`, `GameLobbyChrome.tsx`)**:
  - Menghadirkan kartu **`Hadiah Koin & Bonus Siap Diklaim!`** (`#home-unclaimed-rewards`) langsung di Beranda untuk Check-In Harian, Tier Season Pass yang sudah terbuka, dan Misi Harian selesai dengan tombol **`Klaim`** per item, **`Klaim Semua`**, lencana angka pada tab **`Hadiah`**, serta notifikasi push HP (`pintarverse-unclaimed-rewards`).
- **Verifikasi Lintas 6 Platform & Pembaruan Galeri README (`docs/screenshots/`, `README.md`)**:
  - Memverifikasi *layout* `0px horizontal overflow` dan memperbarui tangkapan layar pada **Laptop/PC (`1440×900`)**, **iPad Landscape (`1024×768`)**, **iPad Portrait (`768×1024`)**, **Foldable Unfolded (`840×674`)**, **Foldable Cover (`344×882`)**, dan **HP Mobile (`390×844`)** beserta layar fitur Notifikasi Swipe dan Rawat 3D PET Lv.5.

---

## [v.1.2.0-PintarVerse] — 2026-12-10

### Added & Changed
- **Rebranding Menyeluruh ke `PintarVerse · Dunia Belajar, Arena Juara`**:
  - Menyelaraskan seluruh teks publik, judul tab, header lobi, podium 3D, kartu bagikan prestasi, **Dunia Belajar 3D**, **PintarVerse Academy**, **Content Studio CMS**, **Portal RBAC**, Rapor PDF, nama paket (`package.json`), dan cache PWA (`pintarverse-shell-v15`) menjadi **PintarVerse**.
- **Co-Op Arena Raid Boss Progresif Lv.1–5 & Soal Acak Harian/Sesi (`LiveRaidModal.tsx`)**:
  - Mengacak soal dan urutan tantangan setiap hari/sesi baru serta membuka Boss level berikutnya secara berurutan dengan bobot tingkat kesulitan pertanyaan yang semakin menantang.
- **Ekspansi Leveling hingga Level 20 Supreme & 13 Medali Baru (`leveling.ts`, `achievements.ts`, `quests.ts`)**:
  - Menambah jenjang level puncak menjadi **Level 20 (`Grandmaster PintarVerse`)** bersama **13 medali/stiker baru** di semua mode (Check-In, Raid Boss, Duel 1v1 Mabar, Misi Penyelamatan Materi).
- **Check-In Harian Persisten + Reset Otomatis 07:00 WIB (`EngagementHubModal.tsx`, `server.ts`)**:
  - Memastikan status Check-In tersimpan ke server & *fallback* lokal agar tidak hilang saat refresh, dengan aturan reset siklus otomatis pukul **07:00 WIB** hari berikutnya.
- **Tombol Logout Siswa, Peringatan Wajib PIN, Reset PIN & Tautan Masuk Ortu/Admin (`StudentArena.tsx`, `StudentPersonalProfile.tsx`, `ParentPortalView.tsx`, `AdminContentStudioView.tsx`, `server.ts`)**:
  - Menambahkan tombol **Keluar / Ganti Akun (Logout)** bagi siswa dengan peringatan PIN Login sebelum keluar, memperbaiki sinkronisasi penyimpanan PIN baru ke profil aktif, serta menghadirkan fitur **Atur PIN / Reset PIN / Buat Tautan Masuk Sekali Klik** di Portal Orang Tua & Admin.
- **Banner & Popup Tantangan Duel 1v1 Mabar + Push Notification HP (`MabarDuelPromoModal.tsx`, `pushNotifications.ts`)**:
  - Menghadirkan notifikasi HP otomatis (pengingat buat PIN bagi akun yang belum punya PIN, Daily Check-In, Raid Boss baru, Event, Misi Harian, & Duel 1v1) beserta banner khusus tantangan Duel 1v1 Mabar.
- **Perbaikan UI Announcement Ticker (`FeatureAnnouncementTicker.tsx`) & Galeri Screenshot Lengkap (`README.md`, `docs/screenshots/`)**:
  - Merapikan tata letak kapsul pengumuman ticker dengan badge bulat serasi dan gradasi tepi halus di desktop maupun HP, serta memperbarui seluruh dokumentasi & tangkapan layar aplikasi di `README.md`.

---

## [v.0.11.5-Release] — 2026-12-06

### Fixed
- **Posisi Tengah Avatar 3D & Pijakan Ground Courtyard (`GameLobbyStage.tsx`, `RobloxAvatar3D.tsx`)**:
  - Memosisikan karakter 3D, label `SUKMA WORLD` / `SCIENCE WORLD 3D`, dan tombol **`Jelajahi Sekarang`** tepat di tengah horizontal panggung Beranda desktop/tablet dengan gelembung sapaan di kiri atas dan panel ringkas **`Misi Harian`** di sisi kanan.
  - Menghilangkan piringan mengambang putih/krem pada `transparentStage`, menggantinya dengan bayangan kontak halus di lantai batu kastil serta penyesuaian jarak kamera agar sepatu karakter menapak rapi di pelataran utama baik dengan maupun tanpa PET pendamping.
- **Menu Bawah 5 Tombol & Highlight Eksklusif `Hadiah Utama` (`GameLobbyChrome.tsx`, `StudentArena.tsx`)**:
  - Merapikan bilah navigasi bawah menjadi tepat 5 menu (**Beranda**, **Mini Game**, **Hadiah Utama**, **Studio & Shop**, **Leaderboard**) serta memindahkan **`Panduan & Tur Interaktif`** ke menu **Pengaturan**.
  - Menyelaraskan bilah footer `GameBottomDock` secara penuh di dalam bingkai desktop/tablet dan menghapus highlight kotak pada tombol **Beranda** agar hanya tombol tengah **Hadiah Utama / Hadiah** yang tampil menonjol.
- **Responsivitas Lintas Perangkat (HP, Foldable, iPad, Laptop/PC) & HUD (`GameLobbyChrome.tsx`, `LiveActivityTicker.tsx`, `RobloxAvatar3D.tsx`, `StudentPersonalProfile.tsx`, `AchievementBadges.tsx`)**:
  - Memisahkan posisi badge `#rank` (`-left-2`) dan `Lv.` (`-right-2`) pada `RobloxAvatarSnapshot` agar tidak bertabrakan pada kartu profil mobile.
  - Menyesuaikan lebar fleksibel identitas dan label tombol `GameTopHud` pada rentang `768px–840px` (iPad Portrait & Foldable Unfolded), menggeser `LiveActivityTicker` ke bawah header HUD (`md:top-[170px]`), serta memverifikasi *horizontal overflow* `0px` di seluruh ukuran layar (`docs/screenshots/home-*.png`).
  - Memulihkan utilitas penulisan JSON atomik `server/atomicFs.ts` agar server Express + Vite berjalan normal di port `3000`.

---

## [v.0.11.4-Phase6] — 2026-12-05

### Security & Fixed
- **Penutupan Kebocoran Field Rahasia di `PATCH /api/parent/students/:id` (`server.ts`)**: Menyaring daftar `parentStudents` berdasarkan peran aktor dan menerapkan `stripSecretStudentFields` agar `lockToken`, `recoveryPinHash`, dan `recoveryPinSalt` tidak pernah dikirim ke klien.
- **Cleanup Resource Unmount WebGL (`RobloxPodium3D.tsx`)**: Memastikan seluruh objek panggung podium didisposisi bersih saat unmount.

---

## [v.0.11.3] — 2026-12-05

### Added
- **Upgrade Karakter 3D Roblox R15 Putra & Putri + 13 Item Toko Koin Baru**: Menambahkan mode karakter Putra & Putri, detail wajah kanvas `512×512`, rok 3D, gaya rambut berlapis, dan 13 item aksesoris/kostum/sayap baru di `SHOP_CATALOG` & `server.ts`.

### Fixed
- **Panggung Avatar Lobi & Hapus Teks Aturan Poin di Leaderboard**: Merapatkan posisi PET pendamping, auto-zoom kamera untuk PET terbang/sayap lebar, dan menyederhanakan subjudul `SubjectLeaderboard.tsx`.

---

## [v.0.11.2] — 2026-12-05

### Added
- **PIN Login Siswa (`4–6 digit`), Onboarding Jenjang Wajib, Tur Interaktif 6 Langkah & Arsip Event Selesai (`FinishedEventsSection.tsx`)**.

### Fixed
- **Deduplikasi Notifikasi Live (`useLiveActivityTicker.ts`) & Tombol Tutup Popup Event Mingguan (`SundayPromoModal.tsx`)**.

---

## [v.0.11.1] — 2026-12-05

### Added
- **PIN Pemulihan Akun Siswa (`scryptSync`), Banked Overflow XP Pasca-Lv.15 (`XP Ditahan`), serta Edit & Hapus Paket Soal Portal Guru**.

### Fixed
- **Penyimpanan Atomik, CORS Allowlist, Token Portal Memori JS & Pembatasan Kuota Firestore**.

---

## [v.0.11.0-Phase5] — 2026-12-05

### Added
- **Arsitektur RBAC 3 Peran (`Parent`, `Teacher`, `Admin`), Google Login Portal, Studio Materi & Bank Soal 6 Tipe, serta Dry-Run Impor/Ekspor CSV/JSON (`server/rbac.ts`, `server/portalRoutes.ts`, `server/cmsValidation.ts`)**.

---

## [v.0.10.0-Phase4] — 2026-12-03

### Added
- **Character Studio 360°, Pusat Prestasi & Hadiah 4 Tab (`RewardsGiftModal.tsx`), Podium 2.5D Fallback, serta Idempotency Transaksi Toko (`clientTxId`)**.

---

## [v.0.9.0-Phase3] — 2026-12-03

### Added
- **4 Mode Quiz & Exam Arena (`practice`, `challenge`, `exam`, `event`), Cadangan Draft Sesi (`sessionStorage`) & Antrean Sinkronisasi Idempoten (`pendingSyncQueue.ts`)**.

---

## [v.0.11.5-Release] — 2026-12-06

### Fixed
- **Posisi Tengah Avatar 3D & Pijakan Ground Courtyard (`GameLobbyStage.tsx`, `RobloxAvatar3D.tsx`)**:
  - Memosisikan karakter 3D, label `SUKMA WORLD` / `SCIENCE WORLD 3D`, dan tombol **`Jelajahi Sekarang`** tepat di tengah horizontal panggung Beranda desktop/tablet dengan gelembung sapaan di kiri atas dan panel ringkas **`Misi Harian`** di sisi kanan.
  - Menghilangkan piringan mengambang putih/krem pada `transparentStage`, menggantinya dengan bayangan kontak halus di lantai batu kastil serta penyesuaian jarak kamera agar sepatu karakter menapak rapi di pelataran utama baik dengan maupun tanpa PET pendamping.
- **Menu Bawah 5 Tombol & Highlight Eksklusif `Hadiah Utama` (`GameLobbyChrome.tsx`, `StudentArena.tsx`)**:
  - Merapikan bilah navigasi bawah menjadi tepat 5 menu (**Beranda**, **Mini Game**, **Hadiah Utama**, **Studio & Shop**, **Leaderboard**) serta memindahkan **`Panduan & Tur Interaktif`** ke menu **Pengaturan**.
  - Menyelaraskan bilah footer `GameBottomDock` secara penuh di dalam bingkai desktop/tablet dan menghapus highlight kotak pada tombol **Beranda** agar hanya tombol tengah **Hadiah Utama / Hadiah** yang tampil menonjol.
- **Responsivitas Lintas Perangkat (HP, Foldable, iPad, Laptop/PC) & HUD (`GameLobbyChrome.tsx`, `LiveActivityTicker.tsx`, `RobloxAvatar3D.tsx`, `StudentPersonalProfile.tsx`, `AchievementBadges.tsx`)**:
  - Memisahkan posisi badge `#rank` (`-left-2`) dan `Lv.` (`-right-2`) pada `RobloxAvatarSnapshot` agar tidak bertabrakan pada kartu profil mobile.
  - Menyesuaikan lebar fleksibel identitas dan label tombol `GameTopHud` pada rentang `768px–840px` (iPad Portrait & Foldable Unfolded), menggeser `LiveActivityTicker` ke bawah header HUD (`md:top-[170px]`), serta memverifikasi *horizontal overflow* `0px` di seluruh ukuran layar (`docs/screenshots/home-*.png`).
  - Memulihkan utilitas penulisan JSON atomik `server/atomicFs.ts` agar server Express + Vite berjalan normal di port `3000`.

---

## [v.0.11.4-Phase6] — 2026-12-05

### Security & Fixed
- **Penutupan Kebocoran Field Rahasia di `PATCH /api/parent/students/:id` (`server.ts`)**: Menyaring daftar `parentStudents` berdasarkan peran aktor dan menerapkan `stripSecretStudentFields` agar `lockToken`, `recoveryPinHash`, dan `recoveryPinSalt` tidak pernah dikirim ke klien.
- **Cleanup Resource Unmount WebGL (`RobloxPodium3D.tsx`)**: Memastikan seluruh objek panggung podium didisposisi bersih saat unmount.

---

## [v.0.11.3] — 2026-12-05

### Added
- **Upgrade Karakter 3D Roblox R15 Putra & Putri + 13 Item Toko Koin Baru**: Menambahkan mode karakter Putra & Putri, detail wajah kanvas `512×512`, rok 3D, gaya rambut berlapis, dan 13 item aksesoris/kostum/sayap baru di `SHOP_CATALOG` & `server.ts`.

### Fixed
- **Panggung Avatar Lobi & Hapus Teks Aturan Poin di Leaderboard**: Merapatkan posisi PET pendamping, auto-zoom kamera untuk PET terbang/sayap lebar, dan menyederhanakan subjudul `SubjectLeaderboard.tsx`.

---

## [v.0.11.2] — 2026-12-05

### Added
- **PIN Login Siswa (`4–6 digit`), Onboarding Jenjang Wajib, Tur Interaktif 6 Langkah & Arsip Event Selesai (`FinishedEventsSection.tsx`)**.

### Fixed
- **Deduplikasi Notifikasi Live (`useLiveActivityTicker.ts`) & Tombol Tutup Popup Event Mingguan (`SundayPromoModal.tsx`)**.

---

## [v.0.11.1] — 2026-12-05

### Added
- **PIN Pemulihan Akun Siswa (`scryptSync`), Banked Overflow XP Pasca-Lv.15 (`XP Ditahan`), serta Edit & Hapus Paket Soal Portal Guru**.

### Fixed
- **Penyimpanan Atomik, CORS Allowlist, Token Portal Memori JS & Pembatasan Kuota Firestore**.

---

## [v.0.11.0-Phase5] — 2026-12-05

### Added
- **Arsitektur RBAC 3 Peran (`Parent`, `Teacher`, `Admin`), Google Login Portal, Studio Materi & Bank Soal 6 Tipe, serta Dry-Run Impor/Ekspor CSV/JSON (`server/rbac.ts`, `server/portalRoutes.ts`, `server/cmsValidation.ts`)**.

---

## [v.0.10.0-Phase4] — 2026-12-03

### Added
- **Character Studio 360°, Pusat Prestasi & Hadiah 4 Tab (`RewardsGiftModal.tsx`), Podium 2.5D Fallback, serta Idempotency Transaksi Toko (`clientTxId`)**.

---

## [v.0.9.0-Phase3] — 2026-12-03

### Added
- **4 Mode Quiz & Exam Arena (`practice`, `challenge`, `exam`, `event`), Cadangan Draft Sesi (`sessionStorage`) & Antrean Sinkronisasi Idempoten (`pendingSyncQueue.ts`)**.

---

## [v.0.8.0-Release] — 2026-12-02

### Added
- **Kompensasi Permintaan Maaf Server +1.000 Koin Gratis (`compensation-2026-12-01`)**:
  - Menambahkan kompensasi otomatis sebesar **`+1.000 Koin Belajar Gratis`** kepada seluruh akun siswa terdaftar sebagai permohonan maaf atas kendala sinkronisasi server sebelumnya.
  - Menampilkan modal pemberitahuan interaktif dan banner notifikasi di `StudentArena.tsx` (dengan tombol langsung ke Toko Avatar maupun lanjut belajar) lengkap dengan efek konfeti dan audio selebrasi saat siswa masuk ke lobi.
  - Pencatatan menggunakan `claimedQuests['compensation-2026-12-01']` & `claimedQuestRewards['compensation-2026-12-01:sync_apology_1000']` sehingga kompatibel penuh dengan server JSON, Portable Passport, dan aturan keamanan Cloud Firestore.

### Fixed
- **Perbaikan Sinkronisasi Manual Cloud Firestore (`PERMISSION_DENIED`)**:
  - Mengisolasi pembacaan `configs/global-parent-config` agar tidak terkena penolakan rule `list` pada koleksi `/configs` milik akun lain.
  - Mengubah pembaruan dokumen `students`, `results`, `learning`, dan `configs` yang sudah ada di Cloud Firestore menggunakan **partial update (`batch.update` / `updateDoc`)** agar field immutable (`serverCreatedAt`, `createdAt`, `completedAt`, `ownerUid`) terjaga sesuai `firestore.rules`.
  - Menambahkan pemecahan batch bertahap (*phased batch commits*) dan fallback penyimpanan per dokumen di `src/services/firebaseClient.ts` untuk keandalan maksimal saat sinkron manual.
- **Perbaikan Race Condition Passport Awal & Cache Hadiah Misi**:
  - Memperbaiki urutan bootstrap passport di `src/App.tsx` serta meneruskan `claimedQuestRewards` dari `localStorage` maupun API `/api/learning/state` agar status kompensasi dan hadiah misi langsung terbaca konsisten.
  - Memperbarui Service Worker PWA ke `arena-sukma-shell-v9` (`public/sw.js`) dan memulihkan cadangan terpadu `backup-arena-sukma-2026-12-01.json`.

---

## [v.0.7.0-Release] — 2026-12-01

### Added
- **Platform Terpisah Kelas 8 SMP — `ARENA SAINS` (OSN IPA Tingkat Provinsi)**:
  - **40 Soal Prediksi OSN IPA SMP (`src/data/smp8Science.ts`)**: Disusun interaktif dalam **4 Modul Berurutan** (`Biologi Sel & Genetika`, `Ekologi & Bioteknologi`, `Mekanika & Fluida`, `Listrik, Optik & Antariksa`, @10 soal) tanpa pembatasan hari (*sequential-only*), lengkap dengan fitur XP, Koin, Toko Avatar, Misi Harian/Mingguan, dan Misi Jum’at.
  - **40 Video Animasi 3D Interaktif (`InteractiveVideoExplanationModal.tsx`)**: Setiap selesai menjawab soal SMP (benar maupun salah), siswa otomatis memperoleh pop-up simulasi animasi 3D isometrik ringan yang menjelaskan konsep & penyelesaian soalnya, lengkap dengan kontrol Putar/Jeda, Ulangi, suara narasi, dan tombol tutup sewaktu-waktu.
  - **SUKMA World 3D & Academy Khusus SMP (`worldConfig.ts`, `SukmaAcademy.tsx`)**: 5 zona sains tematik (*BioCell Sanctuary, DNA & Eco Genome, Mechanics & Hydro Peak, Optics & Cosmos Spire, Science Duel Citadel*) dengan materi konsep SMP.
  - **Kunci Jenjang Akademik (`gradeId` & `gradeLocked`)**: Seluruh siswa SD eksisting dikunci di `sd-4`, sedangkan pendaftar baru memilih jenjang saat onboarding dan terkunci pada jenjang pilihannya.
- **Misi Mingguan Mystery Drop Hari Jum’at (`fridayDrop.ts` & `FridayDropMarquee.tsx`)**:
  - Aktif setiap hari Jum’at (`00:00–23:59 WIB`) untuk jenjang SD & SMP; menyelesaikan 15 soal (Langka) atau 25 soal (Eksklusif) dengan nilai ≥ 60 langsung membuka item unggulan minggu tersebut secara gratis.
- **Upgrade Pet Phoenix Air, Singa Emas Minggu Berkah & Podium Top 3**:
  - Merancang ulang **Water Phoenix Pet (`av_pet_water_phoenix`)** bertema air dengan efek partikel gelombang air dinamis dan proporsi tubuh & sayap yang serasi.
  - Menambahkan hadiah otomatis **Pet Singa Emas 3D (`av_pet_golden_lion`)** bersama `frame_sunday_champion` bagi penakluk 5/5 Pos Event Minggu (serta paket Minggu Genap: `av_emote_samba_juara` & `av_bg_palace_garden`).
  - Menyesuaikan proporsi tinggi pedestal & skala avatar pada **Podium Top 3 (`RobloxPodium3D.tsx`)**.
  - Memperbarui ikon launcher Android & PWA dengan desain puzzle terbaru berlatar transparan saat terpasang.

### Fixed
- **Normalisasi Koin Misi Harian/Mingguan & Penghapusan Bug Hilang Saat Refresh**:
  - Menyimpan dan mengaudit bonus misi melalui `claimedQuestRewards` di `data/learning.json` agar saldo koin hasil klaim misi harian/mingguan (termasuk kasus Hafizah) tidak pernah hilang setelah refresh atau sinkronisasi.
- **Auto-Sync Otomatis Saat Server Startup / Republish (`baseline 01 Desember 2026 · 16:00 WIB`)**:
  - Mengintegrasikan sinkronisasi otomatis CSV (`rapor-belajar-kelas4-2026-11-30_e2979f15.csv`) dan seluruh snapshot backup JSON (`backup-arena-sukma-2026-12-01.json`) di startup `server.ts`.
  - Menghapus akun `Alfian Alfarisi (0 XP)` dan akun uji coba `Test` secara permanen ke tombstone.

---

## [v.0.6.0-Release] — 2026-11-29

### Added
- **Transformasi Platform Edukasi 3D ARENA SUKMA (`THE LEARNING ADVENTURE`)**:
  - **Identitas Resmi & Multi-Jenjang**: Mengadopsi identitas resmi **ARENA SUKMA** (*LEARN. PLAY. EXPLORE. ACHIEVE.* / *Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!*) dengan dukungan jenjang **SD/MI (Kelas 1–6)**, **SMP/MTs (Kelas 7–9)**, dan **SMA/MA (Kelas 10–12)**.
  - **SUKMA World 3D (`/dunia`)**: Peta dunia interaktif berbasis Three.js dengan 6 pulau tematik (*Math Kingdom, Literacy Forest, Science Galaxy, Culture Kingdom, Skill Arena, Exam Citadel*) serta fallback aman untuk perangkat non-WebGL.
  - **SUKMA Academy (`/academy`)**: Pusat pembelajaran konsep per jenjang lengkap dengan poin ringkas, diagram visual SVG, contoh soal langkah demi langkah, dan sinkronisasi topik selesai (`/api/academy/progress`).
  - **4 Mode Tantangan Arena Ujian (`QuizSession`)**: Pilihan **Practice Mode**, **Challenge Mode**, **Exam Simulation** (dengan *timer* otomatis), dan **Boss Challenge**, ditambah penggabungan soal kustom dari Studio Konten CMS.
  - **Misi Harian & Mingguan (`quests.ts`)**: Sistem misi berhadiah koin ekstra dengan klaim tervalidasi server (`POST /api/students/:id/quests/claim`).
  - **SUKMA Content Studio CMS (`#studio-cms` di `/pantau`)**: Editor konten bagi guru/orang tua untuk menambah bab belajar, soal kustom, jadwal ujian, dan konfigurasi tahun ajaran.
- **Pembaruan Aturan & Hadiah Event Spesial Minggu (`/event-minggu`)**:
  - **Syarat Wajib 6 Badge Mapel Utama**: Siswa wajib menuntaskan minimal **6 badge mata pelajaran utama** sebelum dapat membuka Event Minggu (divalidasi di UI & `HTTP 403` di server).
  - **Hadiah Eksklusif Juara Minggu Berkah**: Menaklukkan Pos 5 Bos Event Minggu otomatis membuka lencana **`sunday-champion`** serta **Bingkai Profil Langka `Juara Minggu Berkah`** (*reward-only*, tidak diperjualbelikan di Toko Avatar).
  - **Poster Promo Event Minggu (`SundayPromoModal`)**: Muncul saat siswa masuk ke lobi beranda; mengklik tombol tutup maupun poster langsung mengarahkan siswa ke halaman Event Minggu.
  - **Countdown WIB & Diskon Level di Profil Anak**: Menampilkan hitung mundur WIB langsung serta tier diskon toko pribadi (`Lv.1–4: 10%`, `Lv.5–8: 25%`, `Lv.9–10+: 50%`) di `StudentPersonalProfile`.
- **Onboarding & Misi Pertama Wajib (`OnboardingFlow`)**:
  - Siswa baru dan akun Level 1 tanpa riwayat sesi diarahkan melalui alur pengenalan interaktif, merancang Avatar 3D awal, lalu dikunci pada pengerjaan misi pertamanya hingga tersimpan minimal 1 hasil kuis.

### Changed
- **Toko Avatar 3D (`CoinShopModal`)**: Seksi **"Gaya Dasar Avatar 3D (Gratis Kapan Saja)"** kini selalu tertutup secara *default* agar tampilan toko lebih ringkas dan rapi.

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
  - Mengganti seluruh aset ikon dengan paket ikon resmi ARENA SUKMA: Master Icon `1024×1024`, Android Adaptive Foreground PNG (`drawable-nodpi/ic_launcher_foreground.png`), `colors.xml` (`#F2EDFF`), Adaptive & Round XML (`mipmap-anydpi-v26`), serta Legacy PNG `mdpi` hingga `xxxhdpi` di `app/src/main/res/`.
  - Memperbarui ikon web dan PWA (`favicon.ico` multi-ukuran 16/32/48, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png` 180×180, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, dan `launcher-master-1024.png`).
  - Memperbarui versi cache Service Worker dan warna latar manifest PWA menjadi `#F2EDFF`.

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
