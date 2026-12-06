# PHASE 5 REPORT — PARENT PORTAL, TEACHER PORTAL & ADMIN CONTENT STUDIO

> **Versi Rilis:** `v.0.11.0-Phase5`  
> **Tanggal Selesai:** 05 Desember 2026  
> **Jenjang Didukung:** `ARENA SUKMA` (Kelas 4 SD) & `ARENA SAINS` (Kelas 8 SMP)  
> **Status:** **Selesai, Terkompilasi Bersih & Terverifikasi**

---

## 1. Ringkasan Eksekutif

**Phase 5** menyelesaikan pembangunan ekosistem pengelolaan dan pemantauan terstruktur untuk **Orang Tua (`Parent`)**, **Guru (`Teacher`)**, dan **Admin (`Admin Content Studio`)** sekaligus menyinkronkan baseline data terbaru **05 Desember 2026** (`17` siswa publik + `1` profil developer terisolasi `stu-ferry`, `462` sesi kuis, `Hafizah` pada `11.685` koin dan `11.095` XP dengan `av_pet_dragon_fire` aktif). Seluruh fitur Phase 1–4 (`Game Lobby`, `SUKMA WORLD 3D`, `SUKMA Academy`, `Quiz & Exam Arena`, `Character Studio 360°`, `Toko Koin`, `Achievement & Reward Center`, dan `Leaderboard Podium 3D`) dipertahankan utuh tanpa rewrite besar.

---

## 2. Deliverables Utama Phase 5

### A. Keamanan RBAC Server-Side & Autentikasi Portal (`server/rbac.ts`, `server/portalRoutes.ts`, `src/utils/portalAuth.ts`, `src/components/portal/PortalAuthGate.tsx`)
- **Penghapusan Spoofing `x-parent-portal: 1`**: Header statis `x-parent-portal: 1` tidak lagi dapat membuka data lintas siswa, mutasi CMS, ekspor/impor, maupun hapus data (otomatis mengembalikan `HTTP 401` tanpa Bearer token valid).
- **Token Sesi HMAC-SHA256 & Verifikasi Terpadu**: Portal mendukung pembuatan Admin perdana melalui antarmuka setup (`POST /api/portal/auth/setup` dengan hash `crypto.scryptSync` + salt acak), login `username + passcode`, maupun Firebase ID Token terverifikasi (`POST /api/portal/auth/firebase`), dengan penyimpanan data akun, kelas, dan audit di store server terpisah `data/rbac.json`.
- **Isolasi Cakupan Peran Ketat**:
  - **`Parent`**: Hanya mengakses siswa di dalam `linkedStudentIds` (akses anak lain, laporan lintas anak, maupun Admin CMS ditolak `HTTP 403`).
  - **`Teacher`**: Hanya mengakses kelas pada `assignedClassIds` dan siswa di kelas tersebut. Seluruh endpoint mutasi ekonomi siswa (XP, koin, item toko, klaim misi, simpan avatar, hapus siswa) serta `/api/portal/admin/*` dan `/api/config` ditolak dengan **`HTTP 403 Forbidden`**.
  - **`Admin`**: Mengakses penuh Struktur Akademik CMS, Studio Materi, Bank Soal 6 Tipe, Paket Latihan & Ujian, Jadwal & Pengaturan WIB, Impor/Ekspor Dry-Run, serta Manajemen Akun & Kelas.
- **Proteksi `lockToken` & Developer Isolation**: `lockToken` dan akun developer `stu-ferry` disaring ketat pada listing publik maupun respons portal standar.

### B. Antarmuka Workspace SaaS Bersih (`ParentHub.tsx`, `ParentPortalView.tsx`, `TeacherPortalView.tsx`, `AdminContentStudioView.tsx`)
- **Workspace 3 Peran & Rute Terdedikasi**: Mendukung rute `/pantau`, `/orangtua`, `/guru`, dan `/admin` dengan sidebar navigasi desktop (`248px`), drawer mobile, top bar (`56px`), lencana peran aktif, dan tombol keluar sesi.
- **Portal Orang Tua (`ParentPortalView.tsx`)**: Ringkasan progres anak terhubung (XP, koin, nilai rata-rata, status materi Academy dipelajari vs belum dipelajari, topik kuat vs perlu diulang), jadwal ujian aktif, pengaturan target KKM & pesan semangat, serta laporan cetak/ekspor CSV khusus anak terhubung.
- **Portal Guru (`TeacherPortalView.tsx`)**: Pemilih kelas sesuai otorisasi guru, tabel ringkas siswa kelas (read-only atas XP & koin), pemetaan topik yang perlu pengulangan kelas, pengelola paket latihan/jadwal khusus kelas & mapel yang ditugaskan, serta ekspor CSV/cetak laporan kelas.
- **Admin Content Studio (`AdminContentStudioView.tsx`)**: 6 sub-panel terstruktur untuk Struktur Akademik (Jenjang, Tahun Ajaran, Kurikulum, Kelas, Mapel, Semester, Bab/Sub-bab/Topik), Studio Materi (`draft` / `published` / `archived`, pratinjau langsung, validasi URL media), Bank Soal 6 tipe penuh, Paket Latihan & Ujian, Jadwal WIB & Event/Quest, serta Impor/Ekspor Dry-Run & Manajemen Akun/Kelas RBAC.

### C. CMS Terstruktur, Validasi Media, Dry-Run Import & Integrasi Siswa (`server/cmsValidation.ts`, `academyData.ts`, `SukmaAcademy.tsx`, `QuizSession.tsx`, `App.tsx`)
- **Penyaringan Ketat `GET /api/cms/public`**: Item materi, soal, maupun paket/jadwal ujian berstatus `draft` atau `archived` disaring di server sehingga tidak pernah bocor ke klien siswa.
- **Validasi URL Media Aman**: Hanya mengizinkan URL gambar/media `https://`, `http://`, atau jalur lokal `/assets/` dan menolak protokol berbahaya (misal `javascript:`) dengan `HTTP 400`.
- **Dukungan Penuh 6 Tipe Soal CMS**: `pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan` (`pairs`), `isian`, dan `uraian_panduan` (`sampleAnswer` + `keyChecklist`) tersambung langsung dari Studio Admin ke `buildCmsQuestionsForSubject` (`src/App.tsx`) dan `QuizSession.tsx`.
- **Konsumsi Academy & Jadwal/Kuota Ujian**: `academyData.ts` mengurutkan bab CMS berdasarkan `order` dan meneruskan `mediaUrl`, `mediaCaption`, serta `linkedPackageId`; `SukmaAcademy.tsx` merender media tervalidasi; `QuizSession.tsx` menegakkan jendela waktu `startsAtWib`–`endsAtWib`, pilihan soal terkurasi `questionIds`, dan batas percobaan `maxAttempts`.
- **Dry-Run Impor CSV/JSON**: `POST /api/portal/admin/import/preview` mengembalikan `validCount`, `errorCount`, `rowErrors` per nomor baris, serta deteksi konflik duplikat (`409 Conflict` bila `confirmOverwrite` bernilai `false`, dan sukses `200 OK` setelah konfirmasi eksplisit).

---

## 3. Ringkasan Verifikasi & Batasan

- **Lulus Penuh**: `compile_applet` (Vite production build), `lint_applet` (`tsc --noEmit` 0 error), 7/7 rute SPA (`/`, `/dunia`, `/academy`, `/pantau`, `/orangtua`, `/guru`, `/admin`) mengembalikan `HTTP 200`, seluruh uji RBAC (`401` anti-spoof, isolasi `Parent` `403`, isolasi & blokir mutasi ekonomi `Teacher` `403`), uji Admin CMS + filter `/api/cms/public` + validasi URL media, uji Dry-Run Import & Export tanpa `stu-ferry`, regresi API Phase 1–4 (`SD4=16`, `SMP8=1`), serta pemulihan atomik `data/*.json` dengan checksum SHA-256 identik 100%.
- **Batasan Lingkungan**: Pengujian klik browser headless (Playwright/Chromium) belum dapat dijalankan di dalam kontainer karena biner `chromium`, `google-chrome`, maupun `playwright` tidak terpasang pada lingkungan eksekusi saat ini (tercatat transparan di `TEST_RESULTS.md`).
- **Kepatuhan Firestore Rules**: Seluruh akun portal, kelas, dan audit disimpan terpisah di `data/rbac.json` serta perluasan CMS tetap di `data/cms.json`, sehingga skema `/students` dan `/results` dengan allowlist `hasOnly(...)` pada `firestore.rules` tetap 100% terjaga.

---

## 4. Kesiapan Fase Berikutnya

Implementasi **Phase 5** telah selesai sepenuhnya. Pengembangan hanya akan dilanjutkan ke **Phase 6** setelah mendapatkan persetujuan eksplisit dari pengguna.
