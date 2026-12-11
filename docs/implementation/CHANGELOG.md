# Changelog · PintarVerse

Seluruh catatan pembaruan, perbaikan bug, dan penambahan fitur pada aplikasi **PintarVerse · Dunia Belajar, Arena Juara** (termasuk track **Arena Sains · OSN IPA SMP**) dicatat secara kronologis pada dokumen ini.

---

## [v.1.2.1-PintarVerse] — 2026-12-11

### Added & Fixed
- **Notifikasi Swipe 1-per-1 & Hapus Semua (`GameLobbyChrome.tsx`, `LiveActivityTicker.tsx`)**: Gestur geser kiri/kanan (`>= 62px`), tombol `×`, **Hapus Semua**, **Tampilkan Ulang**, persistensi per siswa & siklus `07.00 WIB`, kartu prioritas hadiah koin belum diklaim, dan penempatan ulang toast `LiveActivityTicker` ke kanan bawah.
- **Rawat 3D PET Evolusi 5 Tingkat & Persistensi Anti-Reset (`engagementCatalog.ts`, `server/engagement.ts`, `robloxAvatarBuilder.ts`, `EngagementHubModal.tsx`, `RobloxAvatar3D.tsx`)**: Perbaikan bug reset-ke-0 pasca-refresh, 5 tahap transformasi visual 3D (`Lv.1 Tunas` → `Lv.5 Mythic Apex MAX`), batas maks `700 XP` & `10/10` camilan per hari, aksi `Elus Gratis (+15 XP)`, serta perenderan rig 3D pada frame pertama tanpa tabrakan HUD Zoom/Bingkai.
- **Hub Klaim Hadiah Koin di Beranda (`StudentArena.tsx`)**: Panel `#home-unclaimed-rewards` dengan tombol `Klaim` & `Klaim Semua`, badge jumlah di dock `Hadiah`, serta push notif HP bagi hadiah yang belum diklaim.
- **Verifikasi 6 Platform & Dokumentasi (`README.md`, `docs/screenshots/`)**: Screenshot `0px horizontal overflow` lintas Laptop, iPad Landscape/Portrait, Foldable Unfolded/Cover, HP Mobile, Notifikasi Swipe, dan Evolusi 3D PET Lv.5.

---

## [v.1.2.0-PintarVerse] — 2026-12-10

### Added & Fixed
- **Audit & Rebranding Penuh ke PintarVerse** di seluruh komponen UI, header, modal, Academy, Dunia Belajar 3D, Content Studio, Portal RBAC, PDF Rapor, `package.json`, dan `public/sw.js` (`pintarverse-shell-v15`).
- **Co-Op Arena Raid Boss Lv.1–5** dengan pengacakan soal harian/sesi serta progresi tingkat kesulitan antar Boss.
- **Leveling 1–20 + 13 Medali Baru** lintas mode (Duel 1v1 Mabar, Raid Boss, Check-In Beruntun, Misi Penyelamatan Materi).
- **Check-In Harian Reset 07:00 WIB** yang persisten setelah refresh halaman.
- **Keamanan Akun Anak**: Tombol Logout siswa dengan pengingat PIN, perbaikan penyimpanan PIN, serta **Reset PIN & Tautan Masuk Sekali Klik** dari Portal Pantau Orang Tua dan Admin RBAC.
- **Notifikasi Push HP & Banner Duel 1v1 Mabar** + **Perbaikan UI Announcement Ticker (`FeatureAnnouncementTicker.tsx`)** dan pembaruan lengkap `README.md` + 20 screenshot aplikasi di `docs/screenshots/`.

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
  - Menyesuaikan lebar fleksibel identitas dan label tombol `GameTopHud` pada rentang `768px–840px` (iPad Portrait & Foldable Unfolded), menggeser `LiveActivityTicker` ke bawah header HUD (`md:top-[170px]`), serta memverifikasi *horizontal overflow* `0px` di seluruh layar dengan tangkapan layar terbaru di `docs/screenshots/`.
  - Memulihkan utilitas penulisan JSON atomik `server/atomicFs.ts` agar server Express + Vite berjalan normal di port `3000`.

---

## [v.0.11.4-Phase6] — 2026-12-05

### Security & Fixed
- **Penutupan Kebocoran Field Rahasia di `PATCH /api/parent/students/:id` (`server.ts`)**:
  - Menyaring daftar `parentStudents` pada respons JSON berdasarkan peran aktor (`admin` atau `linkedStudentIds` milik `parent`) serta menerapkan `stripSecretStudentFields` agar `lockToken`, `recoveryPinHash`, dan `recoveryPinSalt` tidak pernah dikirim ke klien portal.
- **Cleanup Resource Unmount WebGL (`src/components/RobloxPodium3D.tsx`)**:
  - Memindahkan deklarasi `stageGroupRef` ke atas Effect 1 dan mendisposisi `stageGroupRef.current` (pedestal, label kanvas, trofi, sparkle, dan rig avatar) saat komponen unmount sebelum `disposeStudio()` dan `renderer.dispose()`.

### Verified (Phase 6 Integration, Security & Regression)
- Memverifikasi `41/41` skenario HTTP, multi-jenjang (`sd-4` vs `smp-8`), RBAC (`Parent`, `Teacher`, `Admin`), PIN 4–6 digit, idempotency toko & hasil kuis, paritas `82` item toko + `54` opsi gratis, `getLevelInfo` Lv.15 (`bankedOverflowXp`), `eslint firestore.rules`, `npm run lint`, `npm run build`, `bun audit`, serta integritas `SHA-256` seluruh berkas `data/*.json`.
- Menyinkronkan dokumentasi `docs/implementation/` (`PHASE_6_PLAN.md`, `PHASE_6_PROGRESS.md`, `PHASE_6_REPORT.md`, `TEST_RESULTS.md`, `DATA_COMPATIBILITY.md`, `README.md`) dan `walkthrough.md`.

---

## [v.0.11.3] — 2026-12-05

### Added
- **Upgrade Karakter 3D Roblox R15 Putra & Putri + 13 Item Toko Koin Baru (`robloxAvatarBuilder.ts`, `shopCatalog.ts`, `server.ts`, `OnboardingFlow.tsx`, `CoinShopModal.tsx`, `QuizSession.tsx`)**:
  - Menambahkan mode pilihan **Putra (Cowok)** dan **Putri (Cewek)** pada onboarding, pembuat profil cepat, dan Studio Gaya 360° menggunakan konvensi `skinTone` (`_f` suffix) agar tetap 100% kompatibel dengan skema 10-field ketat `avatar3d` di `firestore.rules`.
  - Meningkatkan detail karakter R15 secara prosedural: kanvas wajah `512×512` beresolusi tinggi (iris berwarna, catchlight, bulu mata & ekspresi baru `face_girl_sweet`, `face_girl_wink`, `face_girl_cool`), proporsi torso & lengan berlekuk untuk karakter Putri, rok 3D mengembang (`pants_skirt_denim`, `pants_skirt_pleated`, `pants_skirt_pink`, `pants_skirt_sukma`), sepatu dengan detail tali/sol, kerah 3D, gaya rambut berlapis (`hair_ponytail`, `hair_long_wavy`, `hair_twin_tails`, `hair_hijab_modern`), serta jaket/gaun gratis baru (`shirt_girl_jacket`, `shirt_girl_pastel`).
  - Menambahkan 13 item baru di `SHOP_CATALOG` & sinkron di `server.ts`: Pita Besar (`av_hat_ribbon_bow`), Topi Baret (`av_hat_beret_paris`), Rambut Pahlawan R15 (`av_hat_tactical_hair`), Tiara Putri (`av_hat_tiara_princess`), Kacamata Cat-Eye (`av_glasses_cat_eye`), Kacamata Hati (`av_glasses_heart`), Jaket Biker Merah (`av_shirt_biker_red`), Seragam Taktis Biru (`av_shirt_tactical_blue`), Gaun Sakura (`av_shirt_sakura_dress`), Gaun Putri Kerajaan (`av_shirt_princess_royal`), Tas Selempang (`av_back_sling_bag`), Boneka Kucing (`av_back_cat_plush`), dan Sayap Kupu-Kupu Bercahaya (`av_back_butterfly_wings`).

### Fixed
- **Avatar Mengambang & Pet Terpotong di Lobi (`GameLobbyStage.tsx`, `RobloxAvatar3D.tsx`, `robloxAvatarBuilder.ts`, `avatarSnapshotCache.ts`)**:
  - Memasang panggung/plinth batu courtyard padat berbingkai emas (`opacity: 1` + bayangan kontak lebih tegas) dan menurunkan posisi stage avatar di mobile/desktop agar menapak rapi di jalan kastil.
  - Memperlebar wadah panggung di `GameLobbyStage`, merapatkan posisi pet pendamping (`pet_dragon_fire` & pet mapel/eksklusif) di `robloxAvatarBuilder.ts`, serta menambahkan zoom-out & pergeseran titik fokus kamera otomatis saat pet atau sayap lebar terpasang pada `RobloxAvatar3D.tsx` dan `avatarSnapshotCache.ts`.
- **Hapus Teks Aturan Poin di Papan Peringkat (`SubjectLeaderboard.tsx`)**:
  - Menghapus kotak teks `Aturan Poin ... XP Adil ... Periode ...` di bagian atas leaderboard publik dan menyisakan keterangan ringkas `Data publik resmi & bebas akun Developer`.

---

## [v.0.11.2] — 2026-12-05

### Added
- **Prompt Pembuatan/Pembaruan PIN Login Siswa & Pelestarian Sinkronisasi (`LoginPinPromptModal.tsx`, `server/usernameSync.ts`, `StudentArena.tsx`)**:
  - Menampilkan dialog khusus bagi siswa yang masuk kembali apabila akun belum memiliki PIN login 4–6 digit (sekali per sesi tanpa bertabrakan dengan popup Promo/Tur), tersimpan aman ke `POST /api/students/:id/recovery-pin` memakai `x-student-token`, serta banner pengingat ringkas di Beranda.
  - Memastikan `syncStudentsAndResultsByUsername` di `server/usernameSync.ts` selalu mempertahankan `recoveryPinSalt` dan `recoveryPinHash` saat normalisasi maupun penggabungan data.
- **Pembaruan Alur Onboarding Awal & Tur Panduan Interaktif (`OnboardingFlow.tsx`, `StudentWalkthrough.tsx`)**:
  - Mewajibkan pemilihan **Jenjang / Kelas (`Kelas 4 SD` vs `Kelas 8 SMP`)** pada Langkah 1 sebelum pembuatan akun maupun login akun lama.
  - Menyertakan pembuatan **Username & PIN Login 4–6 digit** pada Langkah 2 beserta kartu pemulihan/verifikasi akun yang sudah ada.
  - Menambahkan tur 4 kartu fitur interaktif pasca-pendaftaran (`Kuis`, `Peta 3D`, `Toko`, `PIN & Juara`) dan memperluas `StudentWalkthrough` menjadi **6 langkah interaktif** yang otomatis memfokuskan tab terkait.
- **Menu Khusus Event Selesai & Beranda Ringkas 5 Tab (`FinishedEventsSection.tsx`, `StudentArena.tsx`, `GameLobbyStage.tsx`)**:
  - Menyederhanakan area di bawah panggung utama menjadi hub 5 tab horizontal (`Mapel & Jadwal`, `Misi Harian`, `Event Aktif`, `Event Selesai`, `Peringkat & Lencana`) disertai saklar `Ringkas Jadwal` / `Lihat Semua 7 Hari`.
  - Menambahkan komponen arsip `FinishedEventsSection` untuk Event Minggu yang sudah selesai/berakhir, Misi Mystery Drop Jum’at terdahulu atau sudah terbuka, dan jadwal ujian/event CMS yang sudah melewati batas waktu WIB.

### Fixed
- **Popup Notifikasi Aktivitas Live Tidak Mengulang Saat Refresh (`useLiveActivityTicker.ts`)**:
  - Menyimpan daftar ID dan tanda tangan aktivitas yang sudah tampil di `localStorage` (`arena_sukma_seen_live_events_v1`) sehingga riwayat maupun notifikasi lama tidak diputar ulang setiap refresh browser dan hanya tampil 1× saat benar-benar ada aktivitas baru.
- **Tombol Tutup Popup Event Mingguan (`SundayPromoModal.tsx`, `App.tsx`)**:
  - Memisahkan callback `onClose` dari `onRedirectToEvent`: mengklik tombol `X`, backdrop, `"Nanti Saja"`, atau menekan `Escape` menutup popup dan tetap berada di Beranda, sedangkan hanya tombol `"Menuju Arena Event Minggu"` yang mengarahkan ke halaman event.

---

## [v.0.11.1] — 2026-12-05

### Added
- **PIN Pemulihan Akun Siswa (`4–6 digit`) & Banked Overflow XP Pasca-Lv.15 (`server/usernameSync.ts`, `server.ts`, `src/utils/leveling.ts`)**:
  - Menambahkan hashing `scryptSync` + salt acak untuk **PIN Pemulihan Akun** (`POST /api/students/:id/recovery-pin`) dari profil siswa maupun Portal Orang Tua/Admin, lengkap dengan UI input/verifikasi PIN pada `OnboardingFlow`, `QuizSession`, `StudentPersonalProfile`, dan `ParentPortalView`.
  - Mempertahankan batas puncak level di **Level 15** (`11.000 XP`) sambil tetap menabung perolehan XP baru ke `totalXp`/`totalFairXp` dan menampilkan metrik **`XP Ditahan` (`bankedOverflowXp`)** di `StudentPersonalProfile` & `StudentArena`.
- **Edit & Hapus Paket Soal Portal Guru (`server/portalRoutes.ts`, `TeacherPortalView.tsx`)**:
  - Menambahkan `PATCH /api/portal/teacher/packages/:id` dan `DELETE /api/portal/teacher/packages/:id` beserta tombol Edit & konfirmasi Hapus 2-langkah di Portal Guru.

### Fixed
- **Penguatan Keamanan Backend, CORS, Penyimpanan Atomik & Token Portal (`server/atomicFs.ts`, `server/rbac.ts`, `server.ts`, `src/utils/portalAuth.ts`, `CoinShopModal.tsx`, `ParentHub.tsx`)**:
  - Menulis seluruh berkas JSON data secara atomik (*temp file + rename*), menghapus file rahasia disk lama `data/.portal-secret` saat startup, menegakkan allowlist origin CORS (`403` pada preflight tidak dikenal), mewajibkan autentikasi pada `POST /api/ai/motivation`, dan menyimpan token portal lokal khusus di memori JS (`portalAuth.ts`) tanpa menulis secret token ke `sessionStorage`.
  - Memblokir pengambilalihan akun lintas perangkat lewat `confirmSync` tanpa otentikasi PIN/lockToken dan menyembunyikan token perangkat pada ekspor snapshot Admin secara default.
- **Perbaikan Laporan SMP, Reset Filter Mapel Portal & Kuota Firestore (`ParentStudentReportModal.tsx`, `PerformanceChart.tsx`, `RankShare3DModal.tsx`, `AdminContentStudioView.tsx`, `firebaseClient.ts`, `App.tsx`)**:
  - Menyelaraskan modal rapor orang tua, grafik performa, dan kartu bagikan peringkat 3D dengan modul OSN IPA SMP Kelas 8 (`getSubjectsForGrade`), serta mereset dropdown mapel otomatis saat kelas/jenjang berganti di Portal Guru dan Admin.
  - Menambahkan batas `limit(...)` pada seluruh kueri Firestore (`250`/`600`/`25`), memperkaya `stateHash` dengan progres level/item/medali/topik, serta meng-cache pemeriksaan peran portal per UID sebelum memanggil `/api/sync/cloud-merge`.

---

## [v.0.11.0-Phase5] — 2026-12-05

### Added
- **Arsitektur RBAC 3 Peran & Autentikasi Portal Aman (`server/rbac.ts`, `server/portalRoutes.ts`, `src/utils/portalAuth.ts`, `src/components/portal/PortalAuthGate.tsx`)**:
  - Menambahkan store `data/rbac.json` terpisah (menjaga allowlist `firestore.rules` tetap utuh) untuk akun peran **`Parent`**, **`Teacher`**, dan **`Admin`**, kelas/rombel (`classes`), penugasan `linkedStudentIds`/`assignedClassIds`/`assignedSubjectIds`, serta audit log portal.
  - Autentikasi menggunakan hash `crypto.scryptSync` + salt acak maupun Firebase ID Token terverifikasi, menghasilkan Bearer token sesi HMAC-SHA256 berbatas waktu (`8 jam`) tanpa secret hardcoded di kode.
  - Menyediakan endpoint lengkap `/api/portal/auth/*`, `/api/portal/parent/*` (terbatas pada anak terhubung), `/api/portal/teacher/*` (terbatas pada kelas & mapel ditugaskan serta memblokir mutasi ekonomi/akun dengan `403`), dan `/api/portal/admin/*`.
- **Workspace SaaS Portal Parent, Teacher & Admin Content Studio (`ParentHub.tsx`, `ParentPortalView.tsx`, `TeacherPortalView.tsx`, `AdminContentStudioView.tsx`)**:
  - Menyediakan antarmuka SaaS bersih (`sidebar` + `top bar` + indikator peran) pada rute **`/pantau`**, **`/orangtua`**, **`/guru`**, dan **`/admin`** tanpa telemetri maupun elemen 3D berlebih.
  - **Portal Orang Tua**: Pemantauan anak terhubung, progres topik Academy dipelajari vs belum dipelajari, kekuatan & topik perlu diulang, jadwal ujian, target skor & pesan semangat, serta laporan cetak/CSV khusus anak terhubung.
  - **Portal Guru**: Pemilih kelas berotorisasi, tabel siswa read-only atas XP/koin, topik prioritas review kelas, kelola paket latihan/jadwal khusus kelas guru, serta ekspor CSV/cetak laporan kelas.
  - **Admin Content Studio**: 6 sub-panel terstruktur mencakup Struktur Akademik, Studio Materi + pratinjau + validasi media (`draft`/`published`/`archived`), Bank Soal 6 tipe penuh, Paket Latihan & Ujian, Jadwal WIB & pengaturan Event/Quest, serta Impor/Ekspor Dry-Run dan Manajemen Akun & Kelas RBAC.
- **Validasi CMS & Dry-Run Impor/Ekspor (`server/cmsValidation.ts`)**:
  - Validasi URL media aman (`https://`, `http://`, `/assets/`), dukungan 6 tipe soal penuh, dry-run impor CSV/JSON (`/api/portal/admin/import/preview` & `/apply`) dengan laporan error per baris, deteksi duplikat (`409` jika belum konfirmasi), serta ekspor CSV/JSON bebas akun developer `stu-ferry`.

### Changed
- **Integrasi Konsumsi CMS Published ke Aplikasi Siswa (`src/data/academyData.ts`, `src/components/SukmaAcademy.tsx`, `src/components/QuizSession.tsx`, `src/App.tsx`, `src/types/quiz.ts`)**:
  - `GET /api/cms/public` kini menyaring ketat materi, soal, dan paket ujian `draft`/`archived` langsung di server.
  - `academyData.ts` & `SukmaAcademy.tsx` mengurutkan bab CMS berdasarkan `order` dan menampilkan gambar/media tervalidasi serta tautan paket latihan.
  - `buildCmsQuestionsForSubject` & `QuizSession.tsx` mendukung seluruh 6 tipe soal CMS (`pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`), gambar soal (`imageUrl`), pemilihan soal kurasi (`questionIds`), jendela waktu WIB (`startsAtWib`–`endsAtWib`), dan batas percobaan `maxAttempts`.
  - Memperbarui Service Worker PWA ke `arena-sukma-shell-v12` (`public/sw.js`).

### Fixed
- **Baseline Data `2026-12-05` & Penutupan Celah Spoofing Header (`server/usernameSync.ts`, `server.ts`, `CoinShopModal.tsx`, `ContentStudioModal.tsx`, `App.tsx`)**:
  - Memperbarui konstanta baseline `2026-12-05` (`17` siswa publik, `462` sesi kuis, `Hafizah` `11.685` koin / `11.095` XP dengan `av_pet_dragon_fire` aktif) dan mengekspor helper sinkronisasi secara konsisten.
  - Menghilangkan ketergantungan pada header `x-parent-portal: 1` yang mudah dipalsukan dan memigrasikan panggilan portal klien ke `Authorization: Bearer` terverifikasi, serta mencegah kebocoran `lockToken` di seluruh daftar siswa/portal.

- **Integrasi Login Google Langsung & Penguatan Auto-Sync Firestore Opsi B (`PortalAuthGate.tsx`, `ParentHub.tsx`, `portalAuth.ts`, `firebaseClient.ts`, `App.tsx`, `server.ts`)**:
  - Menjadikan **Google Login** metode masuk utama Portal (`/pantau`, `/guru`, `/admin`) memakai Firebase ID Token yang diperbarui otomatis tanpa membutuhkan `PORTAL_AUTH_SECRET` manual; login username & kata sandi tetap tersedia pada opsi alternatif terlipat.
  - Memperkuat auto-pull & auto-merge Firestore Opsi B saat Admin Google membuka web setelah republish (deteksi pembaruan berdasarkan ID/nama, XP, koin, aksesori, avatar, dan config; melewati penulisan ulang dokumen Firestore yang belum berubah agar hemat kuota Starter Tier), serta menambahkan status sinkronisasi dan tombol 1-klik **Unduh Snapshot (.json)** di panel Admin.

---

## [v.0.10.0-Phase4] — 2026-12-03

### Added
- **Character Studio 360° & Toko Koin Terpadu (`RobloxAvatar3D.tsx`, `CoinShopModal.tsx`)**:
  - Kontrol studio interaktif pada kanvas 3D: zoom kamera (`0.78×–1.45×`) lewat tombol `+`/`-`/`100%`, scroll mouse, dan pinch 2 jari layar sentuh, tombol putar otomatis `360°`, kemiringan sudut vertikal lembut (`pitch tilt`), serta **`Reset Tampilan`**.
  - Bilah switcher **Studio Gaya 360° | Katalog Toko Koin | Riwayat Belanja**, dukungan pratinjau kombinasi multi-slot (`pendingDraftPayload`), dan penyimpanan gaya atomik lewat tombol **`Simpan & Kembali ke Lobby`** (`POST /api/students/:id/avatar/save`).
  - Dialog **`Konfirmasi Beli Item`** eksplisit (pembelian satuan maupun paket *bundle*) dengan pratinjau visual, harga normal, potongan diskon level/event, biaya akhir, dan simulasi **`Saldo Setelah Beli`** lengkap dengan generator `clientTxId`.
  - Tab **Riwayat Belanja** terperinci (`GET /api/students/:id/shop/history`) beserta ringkasan sumber perolehan koin per mata pelajaran.
- **Achievement & Reward Center 4 Tab (`RewardsGiftModal.tsx`)**:
  - Mengubah dialog hadiah menjadi **Pusat Prestasi & Hadiah** dengan 4 tab: **`Ringkasan`** (progres XP Adil & Level, saldo Koin & diskon level, misi siap klaim, medali terbaru & target berikut), **`Medali`** (`AchievementBadges` lengkap), **`Misi & Event`** (klaim langsung harian/mingguan + timer WIB), dan **`Riwayat`** (gabungan riwayat klaim misi & transaksi Toko Koin).
- **Backend Transaksi & Simpan Avatar Atomik (`server.ts`, `src/types/quiz.ts`)**:
  - Menambahkan `data/shop-transactions.json` terpisah dari skema `/students` agar aturan `firestore.rules` tetap 100% valid, plus endpoint `GET /api/students/:id/shop/history`, `POST /api/students/:id/avatar/save`, pesan kekurangan koin eksak (`shortfall`, `requiredCoins`, `currentCoins`), dan replay idempotency `clientTxId` pada `POST /api/students/:id/shop/buy`.

### Changed
- **Leaderboard & Podium 3D Lebih Tangguh (`RobloxPodium3D.tsx`, `SubjectLeaderboard.tsx`)**:
  - Mengganti placeholder teks polos saat WebGL gagal/dibatasi menjadi **Panggung Podium 2.5D Top-3** (`#2` Perak kiri, `#1` Emas tinggi dengan mahkota animasi di tengah, `#3` Perunggu kanan) menggunakan `RobloxAvatarSnapshot`.
  - Menambahkan penanganan galat sinkronisasi eksplisit + tombol **`Muat Ulang Peringkat`** dan strip transparansi **Aturan Poin, XP Adil, Periode & Cakupan Aktif**.
- **Integrasi Pintasan Lobby & Single-WebGL Guard (`GameLobbyStage.tsx`, `GameLobbyChrome.tsx`, `StudentPersonalProfile.tsx`, `StudentArena.tsx`, `public/sw.js`)**:
  - Menambahkan pintasan langsung **Studio 360°**, **Toko Koin**, **Pusat Prestasi**, dan **Podium Juara** di Lobi & Profil Pribadi serta tombol **"Lihat di Pusat Prestasi"** pada banner selebrasi medali.
  - Menegakkan batas aman Single-WebGL dengan menjeda kanvas 3D lobi/profil (`showSingleWebGL`) setiap kali modal Studio/Hadiah/Share terbuka.
  - Memperbarui Service Worker PWA ke `arena-sukma-shell-v11`.

---

## [v.0.9.0-Phase3] — 2026-12-03

### Added
- **Arsitektur Lengkap Quiz & Exam Arena (4 Mode Terpadu di `QuizSession.tsx`)**:
  - **Mode 1 · Latihan Konsep (`practice`)**: Filter pilihan per Bab/Topik, opsi tampilan pembahasan **Langsung per Soal** atau **Di Akhir Sesi**, mode santai tanpa nyawa berkurang, serta tautan langsung **"Pelajari di Academy"** yang memetakan topik dengan skor `< 75%` ke topik relevan di `SUKMA Academy` (`findAcademyTopicForWeakTopic`).
  - **Mode 2 · Tantangan Harian & Mingguan (`challenge` + `StudentArena` + `RewardsGiftModal`)**: Penambahan jendela waktu WIB (`startsAt`, `endsAt`, `windowLabel`), status progres eksplisit (`not_started | in_progress | completed | claimed`), pengali bonus misi harian dari Studio Konten CMS (`dailyQuestBonusMultiplier` `1x–3x`), umpan balik galat klaim (`questClaimError`), dan tab **Riwayat** (`getQuestHistory`).
  - **Mode 3 · Simulasi Ujian Formal (`exam`)**: Pembacaan paket jadwal ujian aktif dari CMS (`questionCount` & `showExplanationAfter`), kartu **Briefing Simulasi Ujian** sebelum mulai, penghilangan lifeline (`50:50` dan `Petunjuk`) selama ujian formal, kisi **Navigasi Nomor Soal** lengkap, penanda **Ragu-ragu (`Flag`)**, modal **Konfirmasi Kumpulkan** (ringkasan Dijawab / Ragu-ragu / Kosong), penilaian serentak saat kumpulkan atau waktu habis (`batchGradeAndFinishDeferred`), dan akordion **Pembahasan Lengkap Pasca-Ujian**.
  - **Mode 4 · Event Spesial Terjadwal (`event-minggu` & `misi-jumat`)**: Integrasi batas kuota koin Event Minggu dari CMS (`sundayMaxCoins`), ringkasan aturan event, dan panel **Riwayat Event** terbaru siswa di halaman mulai.
- **Keamanan Draft Sesi, Konfirmasi Keluar & Antrean Sinkronisasi Idempoten (`src/utils/pendingSyncQueue.ts`)**:
  - Penyimpanan cadangan sesi aktif (`kisi4_quiz_draft_v1` di `sessionStorage`) lengkap dengan banner pemulihan **"Sesi Belum Selesai Ditemukan"** apabila halaman tidak sengaja direfresh.
  - Modal konfirmasi keluar sesi ujian/kuis agar progres tidak hilang secara tidak sengaja.
  - Antrean lokal (`kisi4_pending_results_v1` di `localStorage`) dengan badge status sinkronisasi yang jujur (`Menunggu Konfirmasi Server`, `Terkonfirmasi Server`, `Tersimpan Lokal · Belum Tersinkron`, `Ditolak Aturan Server`), tombol **`Kirim Ulang (Retry)`**, dan pembuangan otomatis antrean saat koneksi kembali online.

### Changed
- **Backend Replay Idempotency & CMS Controls (`server.ts`, `ContentStudioModal.tsx`)**:
  - `POST /api/results` kini memeriksa `body.id` terhadap riwayat siswa sebelum mencatat skor; pengiriman ulang dengan ID yang sama langsung mengembalikan `idempotentReplay: true` tanpa menggandakan koin, XP, atau catatan hasil.
  - `ContentStudioModal.tsx` kini menyediakan pengaturan pengali bonus misi harian (`1x–3x`) dan jumlah soal serta opsi pembahasan pasca-ujian pada paket jadwal ujian.

### Fixed
- **Integrasi Data Update `2026-12-03` & Perbaikan Parser CSV Startup (`server/usernameSync.ts`)**:
  - Mengintegrasikan `backup-kisi4-2026-12-03_0d1f7d6b.json` dan `rapor-belajar-kelas4-2026-12-03_88dc8576.csv` (`440` sesi kuis, `17` siswa publik) sebagai baseline sinkronisasi otomatis server (`03 Desember 2026 · 12:24 WIB`) dengan tetap mempertahankan kompensasi `+1.000 Koin` (`compensation-2026-12-01`).
  - Memperbaiki regex tanggal CSV agar mendukung tanggal/bulan/jam 1 digit (`1/12/2026`, `2/12/2026`) sehingga tidak lagi menduplikasi sesi ke timestamp baru saat sinkronisasi ulang.
  - Menambahkan pemetaan mapel SMP-8 (`smp8-biologi-sel`, `smp8-ekologi-biotek`, `smp8-mekanika-fluida`, `smp8-listrik-optik-antariksa`) dan `misi-jumat` di `mapSubjectTitleToId`, serta membersihkan 76 entri duplikat CSV terdampak di `data/results.json` (termasuk memulihkan profil `meizi` menjadi `60 XP`, `1.035 Koin`, `smp8-biologi-sel`).
  - Memperbarui Service Worker PWA (`public/sw.js`) ke `arena-sukma-shell-v10`.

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
