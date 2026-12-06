# Phase 6 Report — Final Integration, Security & Regression Verification

> **Versi Terverifikasi:** `v.0.11.4-Phase6` (verifikasi atas baseline `v.0.11.3` + 2 perbaikan minimal terbukti)  
> **Tanggal Verifikasi:** `05 Desember 2026`  
> **Status Kesiapan Rilis:** **READY FOR STAGING / PREVIEW DEPLOY** (seluruh uji statis, keamanan server-side, RBAC, multi-jenjang, integritas data, dan regresi HTTP lulus; uji visual interaktif headless browser/WebGL belum dijalankan karena ketiadaan biner Chromium/Playwright di kontainer)

---

## 1. Audit Klaim Laporan (`REPORT_UPDATE_KESELURUHAN.md`) vs Codebase Aktual

| # | Klaim pada `REPORT_UPDATE_KESELURUHAN.md` (`v.0.11.3`) | Verifikasi Fakta Codebase & Pengujian | Status |
| :---: | :--- | :--- | :---: |
| 1 | Versi fitur `v.0.11.3` mencakup Phase 5, Security Hardening, Auto-Sync Opsi B, Onboarding/PIN, & R15 Putra/Putri | Terverifikasi pada `CHANGELOG.md`, `server/*`, `src/components/*`, `src/utils/robloxAvatarBuilder.ts`, `src/data/shopCatalog.ts` | **VERIFIED** |
| 2 | Pemisahan ketat `ARENA SUKMA (Kelas 4 SD)` & `ARENA SAINS (Kelas 8 SMP)` | `GET /api/leaderboard/all?grade=sd-4` (`16` siswa SD) terpisah dari `grade=smp-8` (`1` siswa `meizi`), perpindahan lintas tier `sd <-> smp` via `POST /api/students/:id/grade` ditolak `403`, item `tierOnly: 'sd'` ditolak `403` untuk akun SMP | **VERIFIED** |
| 3 | Penghapusan `data/.portal-secret` & token lokal khusus memori JS (`portalAuth.ts`) | `fs.existsSync('data/.portal-secret') === false`; token lokal disimpan hanya di `inMemoryLocalToken`, Google SSO via Firebase ID Token | **VERIFIED** |
| 4 | RBAC 3 peran (`Parent`, `Teacher`, `Admin`), blokir `x-parent-portal: 1` & blokir mutasi ekonomi Guru | `41` skenario HTTP & RBAC PoC lulus; header spoofing `401`, mutasi ekonomi/akun/CMS/config oleh Guru `403`, namun ditemukan kebocoran parsial di `PATCH /api/parent/students/:id` yang **telah diperbaiki** pada Phase 6 | **VERIFIED (Dengan Perbaikan)** |
| 5 | PIN Pemulihan 4–6 digit (`scryptSync`), prompt PIN login ulang, & pelestarian hash saat sinkronisasi | `POST /api/students` (`initialRecoveryPin`), `sync-username` (`401 pin_required`, `403 pin_invalid`, `200` PIN benar), `POST /api/students/:id/recovery-pin` (`200`), serta pelestarian `recoveryPinSalt`/`recoveryPinHash` pada `usernameSync.ts` terverifikasi | **VERIFIED** |
| 6 | Banked Overflow XP pada Level 15 (`11.000 XP`) | `getLevelInfo` untuk `11.000`, `11.095`, dan `15.420` XP menghasilkan `level: 15`, `isMaxLevel: true`, `bankedOverflowXp`: `0`, `95`, `4420` untuk `sd-4` dan `smp-8` | **VERIFIED** |
| 7 | Paritas 82 item Toko Koin & 54 opsi gratis (`Putra`/`Putri`) klien ↔ server | `npx tsx` memastikan `SHOP_CATALOG.length === 82`, `missingShop: []`, `dupShop: []`, `totalFree: 54`, `missingFree: []` | **VERIFIED** |
| 8 | Grounding avatar lobi, anti-potong pet, penghapusan teks `Aturan Poin`, popup live 1×, & close `SundayPromoModal` | Implementasi kode terverifikasi di `GameLobbyStage.tsx`, `RobloxAvatar3D.tsx`, `SubjectLeaderboard.tsx`, `useLiveActivityTicker.ts`, dan `SundayPromoModal.tsx`; render visual WebGL & klik DOM browser nyata belum dijalankan | **NOT VERIFIED (Visual DOM/WebGL)** |
| 9 | Cleanup & lifecycle WebGL 3D (`Avatar3D`, `SukmaWorld3D`, `RobloxPodium3D`) | `Avatar3D` & `SukmaWorld3D` membuang seluruh resource saat unmount; pada `RobloxPodium3D.tsx` ditemukan `stageGroupRef.current` belum dibuang saat unmount Effect 1 dan **telah diperbaiki** | **VERIFIED (Dengan Perbaikan)** |
| 10 | Auto-Sync Firestore Opsi B, batas `limit(...)` kueri, & validasi `firestore.rules` | `firebaseClient.ts` memakai `limit(250/600/25)` & skip penulisan no-op; `npx eslint firestore.rules` exit `0`; eksekusi sinkronisasi langsung terhadap proyek Firestore produksi tidak dijalankan dalam tes kontainer lokal | **VERIFIED (Rules/Static) · REPORTED (Live Cloud)** |
| 11 | Konsistensi angka & versi pada dokumen `docs/implementation/` | Ditemukan drift pada `DATA_COMPATIBILITY.md` (`69` item vs `82`), header `TEST_RESULTS.md`, & `README.md`; seluruhnya disinkronkan pada Phase 6 | **VERIFIED (Setelah Sinkronisasi)** |

---

## 2. Perbaikan Minimal yang Diterapkan pada Phase 6

Tidak ada rewrite, reset data, atau penambahan fitur baru. Hanya dua temuan nyata yang diperbaiki:
1. **Penutupan Kebocoran Field Rahasia pada `PATCH /api/parent/students/:id` (`server.ts`)**:
   - **Temuan:** Properti `parentStudents` pada respons JSON sebelumnya mengembalikan `publicStudents` mentah tanpa `stripSecretStudentFields` dan tanpa penyaringan `linkedStudentIds` untuk peran `parent`.
   - **Perbaikan:** Menyaring `scopedParentStudents` sesuai peran (`admin` vs `parent.linkedStudentIds`) dan menerapkan `stripSecretStudentFields` pada seluruh elemen `parentStudents`.
   - **Verifikasi:** Uji HTTP `PATCH /api/parent/students/stu-hafizah` oleh `Parent` terhubung mengembalikan `HTTP 200`, `parentStudents.length === 1`, dan `0` kemunculan `lockToken`, `recoveryPinHash`, atau `recoveryPinSalt`.
2. **Penutupan Resource Leak Unmount pada `src/components/RobloxPodium3D.tsx`**:
   - **Temuan:** Effect 2 mendisposisi `stageGroupRef.current` saat `podiumSignature` berubah, tetapi cleanup unmount Effect 1 belum memanggil `disposeObject3D(stageGroupRef.current)` ketika komponen langsung ditutup.
   - **Perbaikan:** Memindahkan deklarasi `stageGroupRef` ke atas Effect 1 dan membersihkan `stageGroupRef.current` sebelum `disposeStudio()` dan `renderer.dispose()`.

---

## 3. Verifikasi Integrasi Multi-Jenjang (`sd-4` vs `smp-8`) & Fitur Inti

- **Isolasi Roster, Peringkat & Ekonomi:**
  - `GET /api/students`: `17` siswa publik (`0` `stu-ferry`, `0` secret fields).
  - `GET /api/results`: `462` hasil kuis (`0` `stu-ferry`).
  - `GET /api/leaderboard/all?grade=sd-4`: `16` entri SD (bebas `meizi` dan `stu-ferry`).
  - `GET /api/leaderboard/all?grade=smp-8`: `1` entri SMP (`meizi`), terpisah 100% dari SD.
  - Akun SMP ditolak (`403`) saat membeli item `tierOnly: 'sd'` dan ditolak (`403`) saat mencoba mengubah jenjang kembali ke `sd-4`.
- **CMS, 6 Tipe Soal & Portal:**
  - `GET /api/cms/public` menyaring tuntas `draft` dan `archived` untuk `chapters`, `questions` (6 tipe: `pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`), dan `examSchedules`.
  - Guru `smp-8` hanya melihat kelas/siswa `cls-smp-8-osn`, dapat membuat/mengubah/menghapus paket `smp8-biologi-sel` (`200`), serta ditolak `403` untuk kelas SD maupun seluruh endpoint mutasi ekonomi/akun/CMS/config.
- **Idempotency & Fair XP:**
  - `POST /api/students/:id/shop/buy` dengan `clientTxId` berulang mengembalikan `idempotentReplay: true` tanpa memotong koin ganda.
  - `POST /api/results` dengan ID sama mengembalikan `idempotentReplay: true`.
  - `computeFairSubjectXpSummary` dan `getLevelInfo` menjaga aturan 1× per mapel serta Lv.15 cap (`bankedOverflowXp`).

---

## 4. Keamanan & Audit Dependensi

- **Uji HTTP & RBAC PoC (`41/41 PASS`):**
  - Header spoofing `x-parent-portal: 1` tanpa Bearer token -> `401` di semua endpoint portal/CMS/RBAC/export/merge.
  - `POST /api/ai/motivation` tanpa token -> `401`.
  - CORS origin asing `https://evil.example` -> `OPTIONS 403` dan tanpa header `Access-Control-Allow-Origin`.
  - Takeover `confirmSync: true` anonim -> `403`.
  - Token Bearer palsu -> `401`; kode akses Developer salah -> `403`.
  - `Admin`, `Parent`, dan `Teacher` terisolasi sesuai cakupan masing-masing; `Admin` menolak `mediaUrl: 'javascript:alert(1)'` dengan `400`.
- **Audit Dependensi (`bun audit`):**
  - Ditemukan `11` advisory pada dependensi transitif:
    - `@grpc/grpc-js` (`high`/`low`, via `firebase > @firebase/firestore-compat > @firebase/firestore`) — tidak dipakai oleh server Express maupun path REST/WebChannel SPA inti.
    - `websocket-driver` (`high`, via `firebase > @firebase/database-compat`) — Realtime Database tidak dipakai dalam aplikasi ini.
    - `cross-spawn` (`critical`/`high`) & `minimatch` (`low`) — dependensi CLI dev/linter (`eslint`) dan isu `cross-spawn` spesifik Windows batch spawning, sedangkan runtime produksi berjalan di Linux.
  - Keputusan: Tidak dilakukan upgrade paksa lintas major `firebase`/`eslint` di Phase 6 agar stabilitas kontrak SDK terjaga; tetap dicatat untuk pemeliharaan rutin berikutnya.

---

## 5. Integritas Data Baseline (`data/*.json`)

Seluruh 8 berkas `data/*.json` dibackup secara atomik sebelum pengujian mutasi dan dipulihkan penuh setelah selesai. Checksum `SHA-256` sebelum dan sesudah pengujian identik 100%:
- `data/cms.json`: `3ed213b54108a4a467e46285e699448433422e6e96f555378716242058b1160e`
- `data/config.json`: `42eeaf4dfc62e2e382d419efc12356bf10d04313a0fed0c2f1c820473e7e2f8f`
- `data/deleted-students.json`: `deb4c1b647e03b582fb5205b2bce76eeeb6fc95ab42b7613671fabdd054c74ab`
- `data/learning.json`: `78d2018e4611f9ecc166b47cdc90962f1a179460c0ff90dc9ad1ccfc13d4a444`
- `data/rbac.json`: `a7abbf7a8c66876222d9366d6585e2c98145d27a8b4548d16288976f38095d96`
- `data/results.json`: `59c0b6b8f4442a7c737b5f889528a2c5ac892d60a6413814c8100d8627f1511f`
- `data/shop-transactions.json`: `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`
- `data/students.json`: `c5f7ac1fc610e203f86bb3344235fe6ab3efd8f742e27b05c18f195e2f7e2775`

---

## 6. Keterbatasan Uji & Daftar Cek Manual Preview Browser

Karena biner `chromium`/`google-chrome`/`playwright` tidak terpasang di lingkungan kontainer (`NOT RUN`), mohon lakukan verifikasi klik visual singkat di preview browser sebelum rilis penuh ke siswa:
1. Cek onboarding 3 langkah (pilih Kelas 4 SD / 8 SMP -> Username + PIN + Putra/Putri -> Tur 4 kartu -> Lobi 5 tab).
2. Cek panggung lobi 3D & Studio 360° (avatar Putra & Putri menapak di plinth tanpa mengambang, pet pendamping utuh tidak terpotong, pergantian modal Single-WebGL mulus).
3. Cek popup notifikasi aktivitas live (tidak mengulang riwayat lama setelah `F5`/refresh) dan tombol tutup (`X`) pada popup Event Minggu tetap di Beranda.
4. Cek login Google Portal (`/pantau`, `/guru`, `/admin`) serta indikator sinkronisasi Firestore pada perangkat terotorisasi Admin.
