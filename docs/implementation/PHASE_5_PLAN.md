# Phase 5 Implementation Plan — Parent Portal, Teacher Portal & Admin Content Studio

> **Versi Target:** `v.0.11.0-Phase5`  
> **Tanggal Rencana:** `05 Desember 2026`  
> **Prinsip Utama:** Mempertahankan seluruh hasil Phase 1–4 (`Game Lobby`, `SUKMA WORLD 3D`, `SUKMA Academy`, `Quiz & Exam Arena`, `Character Studio 360°`, `Toko Koin`, `Achievement & Reward Center`, `Leaderboard Podium 3D`, seluruh rute & data siswa `2026-12-05`) tanpa rewrite besar.

---

## 1. Hasil Audit Pra-Implementasi (Fakta Codebase)

### 1.1 Integrasi Data Terbaru `2026-12-05`
- File `backup-kisi4-2026-12-05_e1e1896a.json` (`exportedAt: 2026-12-05T05:31:29.047Z`) dan `rapor-belajar-kelas4-2026-12-05_91ec6242.csv` (`462` sesi kuis) sudah tersinkronisasi oleh `server/usernameSync.ts` menghasilkan **18 profil** (`17` siswa publik + `1` profil developer terisolasi `stu-ferry`), antara lain `Hafizah` (`11.095 XP`, `11.685 Koin`), `Arsakha` (`11.880 XP`, `2.525 Koin`), `Azka` (`11.400 XP`, `1.805 Koin`), `Alfian Alfarizi` (`10.115 XP`, `3.020 Koin`), `Hafiz` (`7.135 XP`, `4.365 Koin`), `meizi` (`smp-8`, `60 XP`, `1.035 Koin`).
- Konstanta fallback di `server/usernameSync.ts` diperbarui ke `2026-12-05` agar indikator baseline di server & portal akurat.

### 1.2 Temuan Keamanan & RBAC (`server.ts`, `ParentHub.tsx`)
1. **Header Spoofing `x-parent-portal: 1`**: `isParentPortalRequest` saat ini hanya memeriksa header `x-parent-portal === '1'`, sehingga siapa pun dapat memanggil endpoint sensitif (`POST /api/cms/save`, `PATCH /api/parent/students/:id`, `DELETE /api/students/:id`, `DELETE /api/results/:id`, `POST /api/parent/restore`, `POST /api/parent/sync-csv`).
2. **Paparan `lockToken` Tanpa Autentikasi**: `GET /api/parent/students` dan `GET /api/parent/backup` belum memeriksa sesi/token terverifikasi dan masih mengembalikan `lockToken` milik seluruh siswa secara terbuka.
3. **Paparan Learning State Global**: `GET /api/learning/state?all=1` mengembalikan data learning seluruh siswa tanpa verifikasi peran untuk portal. (Tetap harus aman untuk siswa login agar Lobi bekerja via `studentId` sendiri tanpa membocorkan akun lain di endpoint admin/parent).
4. **Kepatuhan `firestore.rules`**: Skema Firestore memakai allowlist ketat `hasOnly(...)` untuk `/students`, `/results`, `/learning`, `/configs`. Oleh karena itu seluruh data RBAC, akun portal, kelas/rombel, transaksi toko, serta struktur CMS tambahan wajib disimpan di store server JSON terpisah (`data/rbac.json`, `data/cms.json`) dan **tidak boleh** menambah field non-allowlist ke `StudentProfileRecord` atau melemahkan `firestore.rules`.

### 1.3 Temuan CMS & Konsumsi Siswa (`src/types/platform.ts`, `ContentStudioModal.tsx`, `QuizSession.tsx`, `academyData.ts`)
1. **Draft Leak di `/api/cms/public`**: Endpoint `/api/cms/public` sebelumnya mengembalikan seluruh isi `cms.json` termasuk item `draft` dan `archived`. Wajib difilter di server agar hanya `published` (dan sesuai jadwal aktif bila relevan) yang dikirim ke aplikasi siswa.
2. **Tipe Soal Terbatas di CMS**: `QuizSession.tsx` mendukung 6 tipe soal faktual (`pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`), tetapi `CmsCustomQuestion` dan form CMS sebelumnya hanya mendukung 3 tipe (`pilihan_ganda`, `benar_salah`, `isian`).
3. **Struktur Akademik & Paket Ujian**: Belum tersedia hierarki lengkap (`Jenjang`, `Tahun Ajaran`, `Kelas/Rombel`, `Kurikulum`, `Mata Pelajaran`, `Semester`, `Bab`, `Sub-bab`, `Topik`), pratinjau materi berstatus `draft/published/archived` dengan validasi URL gambar/media, paket latihan/ujian dengan pilihan soal spesifik, batas percobaan, aturan tampil pembahasan, serta impor/ekspor dengan dry-run preview + deteksi duplikat + konfirmasi overwrite eksplisit.

---

## 2. Arsitektur Keamanan & RBAC (`server/rbac.ts` & `data/rbac.json`)

### 2.1 Peran Terpisah & Scoped Server-Side
- **`Student`**: Tetap masuk lewat Lobi & menggunakan `x-student-token` (`lockToken`) per profil siswa untuk bermain, menyelesaikan Academy, Quiz/Exam, berbelanja di Toko Koin, dan melihat profil/peringkat sendiri. Tidak memiliki akses ke Portal Guru, Admin CMS, atau data siswa lain di Portal.
- **`Parent`**: Masuk via Firebase Auth (`email` terdaftar di `rbac.json`) atau akun Portal (`username` + passcode ter-hash `crypto.scryptSync` + salt acak). Hanya dapat mengakses siswa yang terhubung pada `linkedStudentIds` (kecuali juga bertindak sebagai Wali/Admin kelas yang diberi otorisasi eksplisit). Mengakses siswa di luar `linkedStudentIds` menghasilkan **`403 Forbidden`**.
- **`Teacher`**: Masuk via akun Portal / Firebase terverifikasi dengan `role: 'teacher'`. Wajib memiliki `assignedClassIds` (dan opsional `assignedSubjectIds`).
  - Akses kelas/siswa/hasil/laporan hanya untuk siswa yang terdaftar di `assignedClassIds` milik guru tersebut. Mengakses kelas/siswa lain menghasilkan **`403 Forbidden`**.
  - **Blokir Mutasi Ekonomi & Akun Siswa**: Guru dilarang keras mengubah XP, koin, item toko, bingkai, avatar, hadiah event, atau menghapus profil siswa/riwayat hasil — ditolak di UI maupun server (`403 Forbidden`).
- **`Admin`**: Akses penuh ke Portal Orang Tua, Portal Guru, Struktur Akademik CMS, Studio Materi, Bank Soal, Paket Latihan/Ujian, Jadwal & Publikasi, Impor/Ekspor Data, dan Manajemen Peran & Tautan Kelas/Anak.

### 2.2 Autentikasi & Session Token Aman
- **`data/rbac.json`** menyimpan:
  - `accounts`: `{ id, username, displayName, role: 'parent' | 'teacher' | 'admin', email?, passcodeHash?, passcodeSalt?, linkedStudentIds, assignedClassIds, assignedSubjectIds, active, createdAt, updatedAt }`
  - `classes`: `{ id, name, gradeId, academicYear, curriculum, studentIds, homeroomTeacherIds, active }`
  - `auditLogs`: riwayat tindakan manajemen portal & impor terakhir (maks 200 entri).
- **Zero Hardcoded Secrets**:
  - Tidak ada password, PIN, atau secret key yang ditulis hardcoded di kode klien maupun server.
  - Setup pertama kali (`POST /api/portal/auth/setup`) atau verifikasi melalui `PORTAL_ACCESS_CODE` / `DEVELOPER_ACCESS_CODE` / Google Firebase Auth (`verifyFirebaseAdminIdToken` untuk `DEVELOPER_ADMIN_EMAIL` atau email akun `rbac.json`) mengeluarkan token sesi HMAC-SHA256 berbatas waktu (`8 jam`) menggunakan secret dari `process.env.PORTAL_AUTH_SECRET` atau secret acak runtime yang disimpan terisolasi di `data/.portal-secret` (tidak pernah diekspos ke endpoint publik).
  - Header lama `x-parent-portal: 1` **tidak lagi cukup** untuk memberi otorisasi mutasi CMS, impor/ekspor, hapus data, atau akses data lintas siswa.
- **`lockToken` Protection**: Tidak pernah dikembalikan pada listing `/api/parent/students` maupun `/api/portal/*` secara bebas. Hanya perangkat pemilik atau fungsi device-bind eksplisit bagi `Admin`/orang tua pemilik anak terhubung yang sah (itupun tanpa diekspos ke Guru).

---

## 3. Arsitektur Data CMS Terstruktur (`src/types/platform.ts` & `data/cms.json`)

Memperluas `CmsStore` secara **kompatibel mundur** (`version: 2`, seluruh field lama tetap ada dan valid):
1. **Academic Structure**:
   - `educationLevels`: `SD`, `SMP`, `SMA`, plus kustom oleh Admin.
   - `academicYears`: tahun ajaran (`2026/2027`, status aktif/arsip).
   - `curricula`: misal `Kurikulum Merdeka`, `OSN Sains Terstruktur`.
   - `classes`: kelas/rombel terhubung ke jenjang, tahun ajaran, dan daftar siswa.
   - `subjects`: mata pelajaran dinamis terikat ke jenjang/kelas/tahun ajaran + ikon/tema.
   - `semesters`: `Semester 1` / `Semester 2`.
   - `chapters`, `subChapters`, `topics`: struktur Bab -> Sub-Bab -> Topik dengan urutan (`order`).
2. **Material Studio (`chapters` / `materials`)**:
   - Metadata lengkap (`gradeId`, `subjectId`, `semesterId`, `chapterId`, `subChapterId`, `topicId`), ringkasan, poin inti, contoh soal + langkah, URL media/gambar tervalidasi (`https://` atau `/assets/...` aman, menolak `javascript:`/`data:text/html`), urutan, status `draft | published | archived`, serta tautan ke paket latihan terkait.
3. **Question Bank (`questions`)**:
   - Mendukung penuh seluruh 6 tipe `QuizSession`: `pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`.
   - Metadata: `gradeId`, `subjectId`, `chapterId`, `subChapterId`, `topic`, `difficulty: 'mudah' | 'sedang' | 'sulit'`, `status: 'draft' | 'published' | 'archived'`, `imageUrl?`, `hint`, `explanation`, `rubricKeywords?`.
4. **Practice & Exam Packages & Schedules (`examSchedules` / `packages`)**:
   - Jenis paket: `practice` (Latihan), `challenge` (Tantangan), `exam` (Ujian Formal), `boss` (Arena Boss).
   - Pilihan soal manual (`questionIds`) atau kuota (`questionCount`), durasi (`durationMinutes`), jendela WIB (`startsAtWib`, `endsAtWib`, fallback `startDate`/`endDate`), `maxAttempts`, `showExplanationAfter`, `targetClassIds`, `targetGradeIds`, `status: 'draft' | 'published' | 'archived'`.
5. **Strict Student Public Filtering (`/api/cms/public`)**:
   - Hanya mengembalikan item berstatus `published` dan belum melewati status arsip. Item `draft` dan `archived` disaring bersih di server sebelum dikirim ke klien siswa (`StudentArena`, `SukmaAcademy`, `QuizSession`).

---

## 4. Rancangan Endpoint Backend Phase 5 (`server.ts`, `server/rbac.ts`, `server/cmsValidation.ts`)

1. **Auth & Session Portal**:
   - `GET /api/portal/auth/status` — Status inisialisasi akun portal, apakah butuh setup pertama kali, mode autentikasi tersedia (Firebase / Passcode), tanpa membocorkan akun sensitif.
   - `POST /api/portal/auth/setup` — Pembuatan akun Admin pertama kali saat belum ada akun Admin aktif (atau dengan `PORTAL_ADMIN_PASSCODE` / Firebase Admin), menggunakan `scryptSync`.
   - `POST /api/portal/auth/login` — Login dengan `username` + `passcode` atau `POST /api/portal/auth/firebase` (verifikasi `Authorization: Bearer <firebaseIdToken>`). Mengembalikan token sesi & profil akun berlingkup peran (`role`, `linkedStudentIds`, `assignedClassIds`).
   - `GET /api/portal/auth/me` — Mengembalikan konteks sesi portal aktif.
   - `POST /api/portal/auth/logout` — Menandai akhir sesi klien.
2. **Parent Portal Endpoints (`Parent` | `Admin`)**:
   - `GET /api/portal/parent/overview` — Hanya daftar `linkedStudentIds` milik orang tua (atau semua anak jika `Admin`), ringkasan KPI, progres Academy (topik sudah dipelajari vs belum dipelajari), hasil kuis/ujian, kekuatan vs topik perlu diulang, jadwal ujian.
   - `GET /api/portal/parent/students/:id` — Detail 1 anak; mengembalikan `403` jika `studentId` bukan milik orang tua tersebut.
   - `PUT /api/portal/parent/config` — Pengaturan target skor KKM, pesan semangat, pengunci jadwal, nama orang tua (dibatasi `Parent`/`Admin`).
   - `GET /api/portal/parent/export` — Ekspor CSV/JSON laporan khusus anak yang berhak diakses.
3. **Teacher Portal Endpoints (`Teacher` | `Admin`)**:
   - `GET /api/portal/teacher/overview` — Daftar kelas yang ditugaskan (`assignedClassIds`), KPI per kelas, daftar siswa kelas (XP/koin read-only), topik perlu review, jadwal & paket latihan kelas.
   - `GET /api/portal/teacher/classes/:classId` — Detail kelas; mengembalikan `403` jika `classId` tidak ada pada `assignedClassIds` guru (kecuali `Admin`).
   - `GET /api/portal/teacher/students/:id` — Detail siswa dalam kelas guru (`403` bila di luar kelas).
   - `POST /api/portal/teacher/packages` / `PATCH /api/portal/teacher/packages/:id` — Kelola jadwal latihan/ujian **hanya** untuk `assignedClassIds` & `assignedSubjectIds` milik guru (`403` jika di luar cakupan atau mencoba menyentuh endpoint mutasi siswa).
   - `POST /api/portal/teacher/students/:id/mutate-economy` (dan blokir eksplisit di endpoint mutasi XP/koin/toko/delete) — Ditolak dengan **`403 Forbidden`** untuk role `Teacher`.
   - `GET /api/portal/teacher/export` — Ekspor CSV/JSON kelas yang ditugaskan.
4. **Admin Content Studio & System Endpoints (`Admin` only)**:
   - `GET /api/portal/admin/cms` — Mengambil seluruh `CmsStore` termasuk `draft` & `archived`.
   - `PUT /api/portal/admin/cms` — Menyimpan perubahan tervalidasi pada struktur akademik, materi, bank soal (6 tipe), paket ujian, jadwal & publikasi WIB, pengaturan event/daily quest.
   - `POST /api/portal/admin/import/preview` — Validasi file CSV (`rapor-belajar-*.csv`) atau JSON (`backup-kisi4-*.json` / CMS JSON), mengembalikan ringkasan baris valid, error per baris (`rowErrors`), deteksi duplikat, dan flag `requiresOverwriteConfirmation`.
   - `POST /api/portal/admin/import/apply` — Menerapkan impor dengan wajib `confirmOverwrite: true` apabila terdapat konflik/timpa data.
   - `GET /api/portal/admin/export` — Ekspor penuh / terfilter (`json` atau `csv`).
   - `GET /api/portal/admin/rbac` & `POST /api/portal/admin/accounts` & `PATCH /api/portal/admin/accounts/:id` & `PUT /api/portal/admin/classes` — Kelola akun Parent/Teacher/Admin, tautan anak ke Parent, serta penugasan kelas/mapel ke Teacher.
5. **Hardening Endpoint Lama**:
   - `GET /api/parent/students` & `GET /api/parent/backup` & `PATCH /api/parent/students/:id` & `DELETE /api/students/:id` & `DELETE /api/results/:id` & `POST /api/parent/restore` & `POST /api/parent/sync-csv` & `POST /api/cms/save`: wajib membawa token sesi Portal terverifikasi (`Admin`, atau `Parent` sesuai kepemilikan anak pada baca/laporan) dan tidak pernah membocorkan `lockToken` ke daftar publik.

---

## 5. Rancangan UI SaaS Bersih (`src/components/portal/*`)

Mengikuti pedoman `3_saas_dashboard.md`:
- **Zero forced 3D**: Seluruh layar portal Parent, Teacher, dan Admin Content Studio menggunakan antarmuka SaaS bersih (`#F8FAFC` / `#FFFFFF`, border `1px solid #E2E8F0`, aksen `#0F172A` & `#0284C7`, indikator semantik Emerald/Amber/Crimson, tipografi `Plus Jakarta Sans` + `tabular-nums`, sidebar navigasi `240–260px` + header breadcrumb).
- **Zero telemetry widgets**: Tidak ada status ping, API log, atau indikator sistem di UI.
- **Komponen Modular**:
  - `src/components/portal/PortalAuthGate.tsx`: Halaman login/setup Portal + Google Sign-In + pilihan masuk role tanpa menanamkan password/secret default di klien.
  - `src/components/portal/ParentPortalView.tsx`: Ringkasan anak terhubung, progres Academy (topik dipelajari vs belum dipelajari), kekuatan & topik perlu diulang, riwayat hasil, target & jadwal ujian, ekspor HTML/cetak (`ParentStudentReportModal`) & CSV.
  - `src/components/portal/TeacherPortalView.tsx`: Pemilih kelas terotorisasi, daftar siswa dalam tabel ringkas (`36–44px`), progres kelas & topik lemah, pengelola paket latihan/jadwal kelas, ekspor CSV/cetak kelas, penegasan aturan read-only atas XP/koin/hadiah.
  - `src/components/portal/AdminContentStudioView.tsx`: 6 sub-panel terstruktur: (1) Struktur Akademik, (2) Studio Materi + Pratinjau + Validasi Media + Draft/Published/Archived, (3) Bank Soal 6 Tipe + Pratinjau Soal, (4) Paket Latihan & Ujian, (5) Jadwal WIB & Pengaturan Event/Daily Quest, (6) Impor/Ekspor Dry-Run + Manajemen Akun & Tautan Kelas/Anak.
  - `ParentHub.tsx` tetap menjadi wrapper rute `/pantau` (juga mendukung `/guru` dan `/admin` secara kompatibel) yang merender workspace berlingkup peran di atas.

---

## 6. Rencana Pengujian & Dokumentasi

- `npx tsc --noEmit`, `compile_applet`, dan `lint_applet`.
- Restart dev server dan uji API end-to-end terisolasi (dengan backup & restore `data/` + verifikasi SHA-256):
  - Verifikasi data `2026-12-05` (`17` siswa publik, `Hafizah` `11.685` koin / `11.095` XP, `462` hasil).
  - Verifikasi penolakan akses tanpa token / dengan header palsu `x-parent-portal: 1` (`401`/`403`).
  - Verifikasi cakupan `Parent` (sukses untuk anak terhubung, `403` untuk anak lain).
  - Verifikasi cakupan `Teacher` (sukses untuk kelas ditugaskan, `403` untuk kelas lain, `403` untuk mutasi XP/koin/item/hapus siswa).
  - Verifikasi `Admin` CMS CRUD, status `draft`/`archived` tersembunyi dari `/api/cms/public`, 6 tipe soal valid di `QuizSession`, paket & jadwal WIB, dry-run impor & konfirmasi overwrite.
  - Verifikasi regresi Phase 1–4 (`StudentArena`, `Leaderboard`, `Sunday Event`, `Friday Mission`, `Shop idempotency`, `Avatar save`, isolasi `stu-ferry`).
- Pembaruan faktual ke `PHASE_5_PROGRESS.md`, `PHASE_5_REPORT.md`, `TEST_RESULTS.md`, `DATA_COMPATIBILITY.md`, `CHANGELOG.md`, `README.md`.
