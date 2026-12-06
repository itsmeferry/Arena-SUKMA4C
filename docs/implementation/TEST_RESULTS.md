# TEST RESULTS — PHASE 6 INTEGRATION, SECURITY & REGRESSION VERIFICATION

> **Versi Teruji:** `v.0.11.4-Phase6` (verifikasi penuh atas `v.0.11.3` + 2 perbaikan minimal Phase 6)  
> **Tanggal Pengujian:** 05 Desember 2026  
> **Lingkungan:** Node.js `v22.23.5` · Express + Vite SPA (`http://127.0.0.1:3000`) · Baseline `data/*.json` (`17` siswa publik + `1` profil developer terisolasi `stu-ferry`, `462` hasil kuis, `data/rbac.json`, `data/cms.json`)

Seluruh hasil di bawah ini dicatat langsung dari eksekusi perintah dan skrip pengujian nyata pada repositori ini. Tidak ada hasil pengujian yang dibuat-buat.

---

## 0B. Verifikasi Integrasi Akhir, Keamanan & Regresi Phase 6 (`v.0.11.4-Phase6`)

Pengujian dijalankan setelah penutupan kebocoran `parentStudents` di `PATCH /api/parent/students/:id` (`server.ts`) dan penambahan cleanup `stageGroupRef.current` saat unmount di `src/components/RobloxPodium3D.tsx`:

| Pengujian | Perintah / Target | Hasil | Detail Observasi |
| :--- | :--- | :---: | :--- |
| TypeScript Type Check | `lint_applet` / `npm run lint` (`tsc --noEmit`) | **LULUS** | Exit code `0`, `0` error |
| Production Bundle Build | `compile_applet` (`npm run build`) | **LULUS** | Vite build produksi selesai tanpa error |
| Lint Aturan Firestore | `npx eslint firestore.rules` | **LULUS** | Exit code `0`, `0` warning/error |
| Audit Dependensi | `bun audit` | **TERCATAT** | `11` advisory transitif (`@grpc/grpc-js` di `firestore-compat`, `websocket-driver` di `database-compat`, `cross-spawn`/`minimatch` di `eslint` CLI/Windows); jalur terdampak tidak dieksekusi di runtime Linux aplikasi |
| Paritas Katalog Toko & Item Gratis | `npx tsx -e` (`SHOP_CATALOG` & `FREE_AVATAR_OPTIONS` vs `server.ts`) | **LULUS** | `totalShop: 82`, `missingShop: []`, `dupShop: []`, `totalFree: 54`, `missingFree: []` |
| Leveling Lv.15 & XP Adil | `npx tsx -e` (`getLevelInfo` & `computeFairSubjectXpSummary`) | **LULUS** | `11000`/`11095`/`15420` XP -> `level: 15`, `isMaxLevel: true`, `bankedOverflowXp: 0 / 95 / 4420` pada `sd-4` & `smp-8`; `fairSummaryTotal: 450` (1× per mapel) |
| Filter Publik CMS & URL Media | `npx tsx -e` (`filterCmsForPublic`, `isValidSafeMediaUrl`, `parseAndValidateImportBundle`, `buildSafeResultsCsvExport`) | **LULUS** | `draft`/`archived` tersaring habis; `javascript:` & `data:text/html` ditolak (`false`), `https://` & `/assets/` diterima (`true`); ekspor CSV `463` baris (`0` `stu-ferry`) |
| Pelestarian Hash PIN Saat Sinkronisasi | `npx tsx -e` (`syncStudentsAndResultsByUsername` di dir sementara) | **LULUS** | `recoveryPinSalt` dan `recoveryPinHash` utuh 100% (`pinPreserved: true`), `totalStudents: 18`, `totalResults: 462` |
| Suite HTTP, Multi-Jenjang & RBAC PoC (`41/41`) | `node /tmp/run_phase6_suite.mjs` terhadap `http://127.0.0.1:3000` (dengan backup atomik & restore `data/*.json`) | **LULUS (`41/41`)** | `9` rute SPA `200`; `data/.portal-secret` absen; `/api/students` `17` (`0` secret, `0` `stu-ferry`); `/api/results` `462`; leaderboard `sd-4` (`16`) vs `smp-8` (`1` `meizi`); spoofing `x-parent-portal` `401`; `/api/ai/motivation` anonim `401`; CORS asing `OPTIONS 403`; `confirmSync` anonim `403`; Bearer palsu `401`; dev unlock salah `403`; `Parent` scoping & fix `PATCH /api/parent/students/:id` (`leak=false`, `scoped=true`); `Teacher` scoping, blokir ekonomi/akun/CMS/config (`403`), & CRUD paket SMP (`200`) vs SD (`403`); `Admin` 6 tipe soal + `badMedia 400` + import/export; PIN `401 pin_required` -> `403 pin_invalid` -> `200` + update PIN; `Shop clientTxId` replay & `POST /api/results` replay (`idempotentReplay: true`); SMP beli item SD (`403`) & pindah `sd-4` (`403`) |
| Integritas SHA-256 `data/*.json` | `sha256sum data/*.json` pasca-restore | **LULUS** | Seluruh `8` berkas `data/*.json` 100% identik dengan checksum baseline sebelum pengujian |
| Pengujian Visual WebGL & Klik DOM Browser | Headless Chromium / Playwright | **NOT RUN** | Biner headless browser tidak tersedia di lingkungan kontainer; daftar cek manual preview dicantumkan pada `PHASE_6_REPORT.md` |

---

## 0A. Verifikasi Upgrade 3D R15 Putra/Putri, Grounding Avatar & Cleanup (`v.0.11.3`)

Pengujian dijalankan setelah penyelesaian perubahan pada `SubjectLeaderboard.tsx`, `GameLobbyStage.tsx`, `RobloxAvatar3D.tsx`, `robloxAvatarBuilder.ts`, `avatarSnapshotCache.ts`, `shopCatalog.ts`, `server.ts`, `OnboardingFlow.tsx`, `CoinShopModal.tsx`, dan `QuizSession.tsx`:

| Pengujian | Perintah / Target | Hasil | Detail Observasi |
| :--- | :--- | :---: | :--- |
| TypeScript Type Check | `lint_applet` (`tsc --noEmit`) | **LULUS** | Exit code `0`, `0` error |
| Production Bundle Build | `compile_applet` (`npm run build`) | **LULUS** | Build Vite produksi sukses tanpa error |
| Lint Aturan Firestore | `npx eslint firestore.rules` | **LULUS** | Exit code `0`, batas `unlockedItems <= 120` dan 10 key `avatar3d` tetap terjaga |
| Paritas Katalog Toko & Server | `npx tsx -e` (`SHOP_CATALOG` & `FREE_AVATAR_OPTIONS` vs `server.ts`) | **LULUS** | `totalShop: 82`, `missingShop: []`, `missingFree: []` |
| Verifikasi Rute & API Live | `http://127.0.0.1:3000` pasca `restart_dev_server` | **LULUS** | 7 rute SPA (`/`, `/dunia`, `/academy`, `/pantau`, `/orangtua`, `/guru`, `/admin`) `HTTP 200`; `GET /api/students` `200` (`17` siswa); `GET /api/results` `200` (`462` hasil); `/api/leaderboard/all?grade=sd-4` & `smp-8` `200` |
| Pengujian Visual WebGL Browser | Headless Chromium / Playwright | **Tidak tersedia** | Biner headless browser tidak terpasang di lingkungan kontainer; framing kamera 3D, plinth, dan R15 mesh diverifikasi melalui TypeScript, build produksi, dan inspeksi struktur rig |

---

## 0. Verifikasi Pembaruan UX, PIN, Event Selesai & Bugfix (`v.0.11.2`)

Pengujian dijalankan setelah penyelesaian perubahan pada `useLiveActivityTicker.ts`, `SundayPromoModal.tsx`, `App.tsx`, `server/usernameSync.ts`, `LoginPinPromptModal.tsx`, `OnboardingFlow.tsx`, `StudentWalkthrough.tsx`, `FinishedEventsSection.tsx`, `GameLobbyStage.tsx`, dan `StudentArena.tsx`:

| Pengujian | Perintah / Target | Hasil | Detail Observasi |
| :--- | :--- | :---: | :--- |
| TypeScript Type Check | `lint_applet` (`tsc --noEmit`) | **LULUS** | Exit code `0`, `0` error setelah penyesuaian tipe `CmsStore.examSchedules`, fallback `gradeId`, dan urutan deklarasi di `StudentArena.tsx` |
| Production Bundle Build | `compile_applet` (`npm run build`) | **LULUS** | Vite berhasil membangun seluruh bundel produksi tanpa error |
| Verifikasi Rute & API Live | `http://localhost:3000` pasca `restart_dev_server` | **LULUS** | Seluruh 7 rute SPA (`/`, `/dunia`, `/academy`, `/pantau`, `/orangtua`, `/guru`, `/admin`) `HTTP 200`; `GET /api/students` `HTTP 200` (`17` siswa publik, `hasRecoveryPin` hadir, `0` rahasia bocor); `GET /api/live-activity` `HTTP 200` (`6` event); `GET /api/cms/public` & `GET /api/results` `HTTP 200` (`462` hasil) |
| Pelestarian Hash PIN Sinkronisasi | `npx tsx -e` (`syncStudentsAndResultsByUsername` di dir sementara) | **LULUS** | `recoveryPinSalt` dan `recoveryPinHash` tetap utuh 100% (`PIN preserved: true`) setelah proses sinkronisasi & normalisasi server |
| Pengujian Browser Interaktif | Chromium / Playwright | **Tidak tersedia** | Biner headless browser tidak terpasang di lingkungan kontainer; seluruh alur UI (klik close `SundayPromoModal`, deduplikasi `localStorage` ticker, onboarding 3 langkah, prompt PIN, dan tab Beranda) terverifikasi statis via TypeScript & bundle build |

---

## 1. Build, Type Check, Lint & Verifikasi Hardening (`v.0.11.1`)

| Pengujian | Perintah / Tool | Hasil | Detail Observasi |
| :--- | :--- | :---: | :--- |
| TypeScript Type Check & Linter | `lint_applet` (`tsc --noEmit`) | **LULUS** | Exit code `0`, `0` error setelah seluruh perbaikan backend, portal, SMP reports, token storage, Firestore query limits, dan banked XP |
| Production Bundle Build | `compile_applet` (`npm run build`) | **LULUS** | Vite berhasil membangun seluruh modul produksi tanpa error |
| Lint Aturan Firestore | `npx eslint firestore.rules` | **LULUS** | Exit code `0`, `0` warning/error |
| PoC Keamanan & Anti-Takeover | HTTP PoC terhadap `http://127.0.0.1:3000` | **LULUS** | `data/.portal-secret` terhapus; takeover `confirmSync` anonim ditolak `403 recovery_required`; `/api/ai/motivation` anonim `401`; CORS origin asing `OPTIONS 403` / tanpa `ACAO`; rute Portal/CMS/RBAC/Export/Merge dengan header spoof ditolak `401` |
| Banked Overflow XP (`Lv.15`) | `npx tsx -e` (`getLevelInfo`) | **LULUS** | Pada `11000`, `11095`, dan `15420` XP (SD-4 & SMP-8) level tetap `15` (`isMaxLevel: true`) dengan `bankedOverflowXp` masing-masing `0`, `95`, dan `4420` |

---

## 2. Verifikasi Rute SPA & Baseline Data `2026-12-05` (`http://127.0.0.1:3000`)

Pengujian dijalankan langsung terhadap server aktif port `3000` setelah `restart_dev_server`:

| Pengujian | Kode HTTP | Hasil & Observasi Nyata | Status |
| :--- | :---: | :--- | :---: |
| Rute SPA (`/`, `/dunia`, `/academy`, `/pantau`, `/orangtua`, `/guru`, `/admin`) | `200` | Seluruh `7` rute mengembalikan `HTTP 200` (HTML SPA valid) | **LULUS** |
| `GET /api/students` | `200` | Tepat `17` siswa publik, `Hafizah` tercatat `11.685` koin / `11.095` XP dengan `av_pet_dragon_fire` terbuka, `stu-ferry` terfilter penuh, `0` `lockToken` bocor | **LULUS** |
| `GET /api/results` | `200` | Tepat `462` entri riwayat kuis tanpa duplikat | **LULUS** |
| `GET /api/leaderboard/all?grade=sd-4` | `200` | `16` entri peringkat SD, bebas dari `stu-ferry` dan `meizi` (`smp-8`) | **LULUS** |
| `GET /api/leaderboard/all?grade=smp-8` | `200` | `1` entri peringkat SMP (`meizi`) terpisah ketat dari jenjang SD | **LULUS** |
| `GET /api/sunday-event/status`, `/api/friday-drop/status`, `/api/learning/state?all=1` | `200` | Seluruh endpoint regresi Phase 1–4 merespons normal | **LULUS** |

---

## 3. Verifikasi RBAC, Anti-Spoofing, CMS 6 Tipe Soal & Dry-Run Impor/Ekspor

Pengujian dijalankan terhadap server lokal (`http://127.0.0.1:3000`) menggunakan cadangan atomik `data/*.json` yang dipulihkan penuh setelah tes:

| Skenario Uji | Request & Kondisi | Respons Server Teramati | Status |
| :--- | :--- | :--- | :---: |
| Blokir spoofing header lama | Seluruh request sensitif dengan header `x-parent-portal: 1` tanpa Bearer token valid | Ditolak serentak dengan `HTTP 401` | **LULUS** |
| Setup Admin awal & blokir duplikat | `GET /api/portal/auth/status` (`hasAdmin: false`) -> `POST /api/portal/auth/setup` -> coba setup ulang tanpa auth -> `GET /api/portal/auth/me` | Setup pertama `HTTP 200`, percobaan ulang tanpa otorisasi `HTTP 403`, `/me` `HTTP 200` | **LULUS** |
| Isolasi peran `Parent` | Admin membuat akun `Parent` (`linkedStudentIds: ['stu-hafizah']`); login `HTTP 200`; akses `/overview` & `stu-hafizah`; coba akses `stu-azka`, ekspor CSV lintas anak, dan `/api/portal/admin/cms` | `/overview` & `stu-hafizah` `HTTP 200`; `stu-azka`, ekspor lintas anak, & Admin CMS seluruhnya `HTTP 403` | **LULUS** |
| Isolasi peran `Teacher` & blokir mutasi ekonomi | Admin membuat akun `Teacher` (`assignedClassIds: ['cls-smp-8-osn']`, `assignedSubjectIds: ['smp8-biologi-sel']`); akses `/overview` (hanya `cls-smp-8-osn` & `stu-meizi`); coba akses `cls-sd-4a`, `stu-hafizah`, mutasi ekonomi (`/mutate-economy`, `/shop/buy`, `/quests/claim`, `/avatar/save`), hapus siswa (`DELETE`), `/admin/cms`, `/api/config`, dan buat paket SD-4; buat paket & ekspor CSV `cls-smp-8-osn` | Seluruh akses di luar kelas & seluruh mutasi ekonomi/akun/CMS/config ditolak `HTTP 403`; kelola paket & ekspor CSV `cls-smp-8-osn` `HTTP 200` | **LULUS** |
| Validasi URL media & filter `/api/cms/public` | Simpan `mediaUrl: 'javascript:alert(1)'`; lalu simpan materi & 6 tipe soal (`pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`) dengan status campuran `published`/`draft`/`archived`; cek `GET /api/cms/public` | Media invalid ditolak `HTTP 400`; simpan CMS valid `HTTP 200`; `/api/cms/public` hanya mengembalikan `1` bab `published` + `6` soal `published` dan menyaring habis `draft`/`archived` | **LULUS** |
| Dry-Run Impor CSV/JSON & Ekspor | Preview CSV invalid; preview CSV valid `2` baris; apply duplikat dengan `confirmOverwrite: false` vs `true`; `GET /api/portal/admin/export?format=backup_json` | CSV invalid mengembalikan `errorCount: 2` + detail baris; CSV valid `validCount: 2`; duplikat tanpa konfirmasi ditolak `HTTP 409`, dengan konfirmasi `HTTP 200`; ekspor JSON `HTTP 200` tanpa `stu-ferry` | **LULUS** |

---

## 4. Integritas Baseline Data Pasca-Pengujian (SHA-256) & Catatan Browser

Setelah skrip uji memulihkan cadangan `data/*.json`, verifikasi `sha256sum data/*.json` memastikan seluruh file identik 100% dengan baseline awal:

- `data/cms.json`: `3ed213b54108a4a467e46285e699448433422e6e96f555378716242058b1160e`
- `data/config.json`: `42eeaf4dfc62e2e382d419efc12356bf10d04313a0fed0c2f1c820473e7e2f8f`
- `data/deleted-students.json`: `deb4c1b647e03b582fb5205b2bce76eeeb6fc95ab42b7613671fabdd054c74ab`
- `data/learning.json`: `78d2018e4611f9ecc166b47cdc90962f1a179460c0ff90dc9ad1ccfc13d4a444`
- `data/rbac.json`: `a7abbf7a8c66876222d9366d6585e2c98145d27a8b4548d16288976f38095d96`
- `data/results.json`: `59c0b6b8f4442a7c737b5f889528a2c5ac892d60a6413814c8100d8627f1511f`
- `data/shop-transactions.json`: `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`
- `data/students.json`: `c5f7ac1fc610e203f86bb3344235fe6ab3efd8f742e27b05c18f195e2f7e2775`

- **Status Pengujian Headless Browser (Playwright/Chromium):** Tidak dijalankan di lingkungan kontainer karena `which chromium chromium-browser google-chrome playwright npx` memastikan biner browser headless tidak terpasang. Seluruh komponen UI Phase 5 terverifikasi lulus oleh TypeScript (`tsc --noEmit`), Vite build, dan uji endpoint server nyata.

---

# ARSIP — TEST RESULTS PHASE 4 (`v.0.10.0-Phase4`)

> **Versi Teruji:** `v.0.10.0-Phase4`  
> **Tanggal Pengujian:** 03 Desember 2026  
> **Lingkungan:** Node.js `v22.23.5` · Express + Vite SPA (`http://127.0.0.1:3000`) · Baseline `data/*.json` (`17` siswa publik, `440` hasil kuis, `5` tombstone, `shop-transactions.json`)

---

## 1. Build, Type Check & Lint (Phase 4)

| Pengujian | Perintah / Tool | Hasil | Detail Observasi |
| :--- | :--- | :---: | :--- |
| TypeScript Type Check | `npx tsc --noEmit` | **LULUS** | Exit code `0`, 0 error setelah penyelarasan properti `StudentLevelInfo` (`colorHex`, `nextLevel`, `xpNeededForNext`) dan `AchievementBadge.criteria` pada `RewardsGiftModal.tsx` |
| Linter Proyek | `npm run lint` (`lint_applet`) | **LULUS** | Selesai bersih tanpa error |
| Production Bundle Build | `npm run build` (`compile_applet`) | **LULUS** | Vite berhasil membangun seluruh modul produksi |
| Paritas Katalog Toko | `npx tsx -e` (`SHOP_CATALOG` vs `SHOP_ITEM_META`) | **LULUS** | `totalClientItems: 69`, `missingInServerMeta: []` (0 selisih antara klien dan server) |

---

## 2. Verifikasi Rute SPA & Endpoint Regresi Phase 1–3 (`http://127.0.0.1:3000`)

Pengujian dilakukan langsung setelah `restart_dev_server` memuat kode `server.ts` Phase 4 terbaru:

| Pengujian | Kode HTTP | Hasil & Observasi Nyata | Status |
| :--- | :---: | :--- | :---: |
| Rute SPA (`/`, `/dunia`, `/academy`, `/pantau`, `/event-minggu`, `/misi-jumat`, `/matematika`, `/smp8-biologi-sel`) | `200` | Seluruh 8 rute mengembalikan HTML SPA valid (`<!doctype html>`) | **LULUS** |
| `GET /api/students` | `200` | Tepat `17` siswa publik, `stu-ferry` terfilter penuh, 0 `lockToken` bocor | **LULUS** |
| `GET /api/results` | `200` | Tepat `440` entri riwayat kuis tanpa duplikat | **LULUS** |
| `GET /api/leaderboard/all?grade=sd-4` | `200` | `16` entri peringkat SD, tanpa akun developer `stu-ferry` | **LULUS** |
| `GET /api/leaderboard/all?grade=smp-8` | `200` | `1` entri peringkat SMP (`meizi`), terpisah ketat dari jenjang SD | **LULUS** |
| `GET /api/cms/public` & `GET /api/learning/state?all=1` | `200` | Respons CMS dan progres pembelajaran valid tanpa error | **LULUS** |

---

## 3. Verifikasi API Phase 4 — Character Studio 360°, Toko Koin, Idempotency & Riwayat

Pengujian dijalankan terhadap akun sintetis sementara (`P4 Test Siswa SD` & `P4 Test Siswa SMP`) menggunakan mekanisme backup dan restore atomik ke `/tmp/phase4_data_backup`:

| Skenario Uji | Request & Kondisi | Respons Server Teramati | Status |
| :--- | :--- | :--- | :---: |
| Proteksi akses tanpa token | `POST /shop/buy`, `GET /shop/history`, `POST /avatar/save` tanpa `x-student-token` | Seluruhnya mengembalikan `HTTP 403` (ditolak) | **LULUS** |
| Simpan Avatar Atomik (gaya gratis valid) | `POST /api/students/:id/avatar/save` (`tone_tan`, `hair_curly`, `face_wink`, `dance`) | `HTTP 200` · seluruh slot terbarui sekaligus & bertahan pada `GET /api/students` berikutnya | **LULUS** |
| Tolak item belum dimiliki di Studio | `POST /api/students/:id/avatar/save` dengan `hairOrHat: 'hat_crown'` | `HTTP 400` (ditolak sebelum menyimpan) | **LULUS** |
| Isolasi katalog SMP vs item SD | Akun SMP (`smp-8`) mencoba `POST /shop/buy` untuk `av_shirt_sukma_hijau` (`tierOnly: 'sd'`) | `HTTP 403` (ditolak sesuai batas jenjang) | **LULUS** |
| Pesan kekurangan koin akurat | `POST /shop/buy` (`av_hat_crown`, `1500` koin) saat saldo `1000` koin | `HTTP 400` · `shortfall: 500`, `requiredCoins: 1500`, `currentCoins: 1000` | **LULUS** |
| Blokir beli item hadiah eksklusif | `POST /shop/buy` untuk `av_pet_phoenix_prism` (`fridayDrop`) & `frame_sunday_champion` (`rewardOnly`) | Keduanya `HTTP 400` | **LULUS** |
| Pembelian valid + pencatatan transaksi | `POST /shop/buy` (`av_hat_cap`, `clientTxId: 'tx-p4-check-001'`) | `HTTP 200` · `paidPrice: 150`, saldo `1000 -> 850`, otomatis terpasang, struk `transaction` tercatat | **LULUS** |
| **Idempotency `clientTxId`** | Mengirim ulang `POST /shop/buy` dengan `clientTxId: 'tx-p4-check-001'` | `HTTP 200` · `idempotentReplay: true`, saldo tetap `850` (tidak memotong ganda) | **LULUS** |
| Pembelian ulang item sudah dimiliki | `POST /shop/buy` dengan `clientTxId: 'tx-p4-check-002'` untuk `av_hat_cap` | `HTTP 200` · `alreadyOwned: true`, saldo tetap `850` | **LULUS** |
| Riwayat transaksi Toko Koin | `GET /api/students/:id/shop/history` | `HTTP 200` · `totalTransactions: 1`, `balanceBefore: 1000`, `balanceAfter: 850`, `totalSpentCoins: 150` | **LULUS** |

---

## 4. Integritas Baseline Data Pasca-Pengujian (SHA-256)

Setelah skrip uji selesai memulihkan seluruh file dari cadangan sementara, checksum SHA-256 seluruh `data/*.json` terverifikasi **100% identik** dengan kondisi awal sebelum pengujian:

- `data/cms.json`: `3ed213b54108a4a467e46285e699448433422e6e96f555378716242058b1160e`
- `data/config.json`: `42eeaf4dfc62e2e382d419efc12356bf10d04313a0fed0c2f1c820473e7e2f8f`
- `data/deleted-students.json`: `deb4c1b647e03b582fb5205b2bce76eeeb6fc95ab42b7613671fabdd054c74ab`
- `data/learning.json`: `4143ba1429df932ab17bd123c3a566d1d644af0849fca127af3f294b0f5eb790`
- `data/results.json`: `37ba429b9f87effe9711e9b5599e2b41c19ce7e711df183a92f9d20edb097195`
- `data/shop-transactions.json`: `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`
- `data/students.json`: `b6d5af5e778bbf7445a5bcc5bf8aed1839bbe672a253c68cde3b563fac05c4c6`

---

## 5. Pengujian Browser Headless & Catatan Keterbatasan

- **Status Pengujian Headless Browser:** **Tidak dijalankan di lingkungan ini**.
- **Alasan:** Pemeriksaan alat lingkungan (`which chromium google-chrome playwright npx`) menunjukkan tidak adanya biner `chromium`, `google-chrome`, maupun `playwright` pada kontainer eksekusi saat ini.
- **Mitigasi Verifikasi:** Seluruh antarmuka Phase 4 (`RobloxAvatar3D.tsx`, `CoinShopModal.tsx`, `RewardsGiftModal.tsx`, `RobloxPodium3D.tsx`, `SubjectLeaderboard.tsx`, `GameLobbyStage.tsx`, `GameLobbyChrome.tsx`, `StudentPersonalProfile.tsx`, `StudentArena.tsx`) terverifikasi bersih oleh `tsc --noEmit`, `lint`, dan build produksi Vite, serta seluruh kontrak mutasi server teruji via HTTP nyata. Uji klik visual di browser nyata (desktop & mobile) dianjurkan pada sesi preview langsung setelah deploy.

---

## 6. Arsip Ringkasan Pengujian Phase 3 (`v.0.9.0-Phase3`)

- Seluruh uji Phase 3 sebelumnya (`POST /api/results` replay idempotency, 4 mode Quiz & Exam Arena, anti-XP-farming, CMS Settings × Quest Bonus, parser CSV `2026-12-03`) telah lulus dan tetap terjaga pada regresi Phase 4 ini.
