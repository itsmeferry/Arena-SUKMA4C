# Phase 6 Plan — Final Integration, Security & Regression Verification

> **Versi Referensi Awal:** `v.0.11.3` (merujuk `REPORT_UPDATE_KESELURUHAN.md`)  
> **Tanggal Rencana:** `05 Desember 2026`  
> **Prinsip Utama:** Verifikasi faktual atas seluruh klaim, isolasi multi-jenjang (`Kelas 4 SD` vs `Kelas 8 SMP`), audit keamanan & RBAC server-side, pengujian regresi non-destruktif tanpa reset data (`17` siswa publik + `1` profil developer terisolasi `stu-ferry`, `462` hasil kuis), serta perbaikan minimal hanya untuk temuan yang terbukti nyata.

---

## 1. Audit Kondisi Aktual & Pencocokan Klaim (`REPORT_UPDATE_KESELURUHAN.md`)

Seluruh klaim dari `REPORT_UPDATE_KESELURUHAN.md`, `CHANGELOG.md`, `DATA_COMPATIBILITY.md`, dan `TEST_RESULTS.md` diperiksa langsung terhadap source code dan konfigurasi aktual sebelum pengujian eksekusi dijalankan:

| Area / Klaim pada Laporan | Sumber Kode / Konfigurasi Aktual | Status Awal Audit | Catatan Verifikasi Kode |
| :--- | :--- | :---: | :--- |
| Versi aktif fitur `v.0.11.3` (Phase 5 + Security Hardening + UX/PIN + 3D R15 Putra/Putri) | `CHANGELOG.md`, `src/utils/robloxAvatarBuilder.ts`, `src/data/shopCatalog.ts`, `server/portalRoutes.ts` | **VERIFIED** | Seluruh modul Phase 5, hardening, PIN, 5-tab Home, dan R15 Putra/Putri ada di source code (`package.json` tetap memakai placeholder `0.0.0`, versi rilis dilacak via `CHANGELOG.md`). |
| Multi-jenjang `ARENA SUKMA (Kelas 4 SD)` & `ARENA SAINS (Kelas 8 SMP)` terpisah ketat | `src/App.tsx`, `src/data/academyData.ts`, `src/components/SubjectLeaderboard.tsx`, `src/components/ParentStudentReportModal.tsx`, `src/components/RankShare3DModal.tsx`, `server.ts` | **VERIFIED** | Pemilihan jenjang wajib di Onboarding (`sd-4` / `smp-8`), perpindahan lintas tier dikunci (`gradeLocked`), `SubjectLeaderboard` menyaring per jenjang & memisahkan akun developer, laporan SMP memakai `getSubjectsForGrade`. |
| Banked Overflow XP (Lv.15 cap `11.000 XP`) | `src/utils/leveling.ts` (`getLevelInfo`) | **VERIFIED** | `MAX_LEVEL = 15`; XP berlebih tetap bertambah ke `totalXp`/`totalFairXp` dan dilaporkan via `bankedOverflowXp` (`XP Ditahan`). |
| Katalog Toko Koin `82` item & paritas klien-server (`Putra`/`Putri` + 13 item baru) | `src/data/shopCatalog.ts` (`SHOP_CATALOG`) vs `server.ts` (`SHOP_ITEM_META`) | **REPORTED** | Daftar item baru & slot ditemukan di kedua berkas; paritas lengkap akan diuji via skrip `npx tsx`. |
| Grounding Avatar & Anti-Potong Pet di Lobi + Hapus teks `Aturan Poin` Leaderboard | `src/components/GameLobbyStage.tsx`, `src/components/RobloxAvatar3D.tsx`, `src/components/SubjectLeaderboard.tsx` | **VERIFIED (Kode) / NOT VERIFIED (Visual WebGL)** | Plinth batu courtyard, offset kamera dinamis, dan penghapusan kotak teks `Aturan Poin` terverifikasi di source; render visual browser nyata belum diuji karena ketiadaan Chromium/Playwright. |
| Penghapusan `data/.portal-secret`, token memori `portalAuth.ts`, HMAC-SHA256 `8 jam` | `server/rbac.ts`, `src/utils/portalAuth.ts` | **VERIFIED** | `removeLegacySecretFile` berjalan saat startup; token passcode hanya di memori JS (`inMemoryLocalToken`); Google SSO memakai Firebase ID Token dinamis. |
| RBAC 3 Peran (`Parent`, `Teacher`, `Admin`), blokir `x-parent-portal: 1` & blokir mutasi ekonomi Guru | `server/rbac.ts`, `server/portalRoutes.ts`, `server.ts` | **VERIFIED (Dengan 1 Temuan Kebocoran Parsial)** | `requireRoles` memblokir header spoofing lama & mutasi ekonomi oleh Guru, namun ditemukan `PATCH /api/parent/students/:id` (`server.ts:2892`) mengembalikan `parentStudents: publicStudents` tanpa `stripSecretStudentFields`. |
| Recovery PIN 4–6 digit (`scryptSync` + salt) & pelestarian saat sinkronisasi | `server/usernameSync.ts`, `server.ts`, `src/components/LoginPinPromptModal.tsx`, `src/components/OnboardingFlow.tsx` | **VERIFIED** | Hashing `scryptSync`, blokir `confirmSync` anonim, prompt PIN login ulang, dan pelestarian `recoveryPinSalt`/`recoveryPinHash` terimplementasi. Perlu uji HTTP langsung. |
| Popup Notif Live 1× & Tombol Close `SundayPromoModal` | `src/hooks/useLiveActivityTicker.ts`, `src/components/SundayPromoModal.tsx`, `src/App.tsx` | **VERIFIED (Kode) / NOT VERIFIED (DOM)** | Deduplikasi `localStorage` (`arena_sukma_seen_live_events_v1`) dan pemisahan `onClose` vs `onRedirectToEvent` terverifikasi di source; interaksi klik DOM belum dapat dijalankan via Playwright. |
| Auto-Sync Firestore Opsi B, `limit(...)` kueri, & kepatuhan `firestore.rules` | `src/services/firebaseClient.ts`, `src/App.tsx`, `firestore.rules`, `firebase-blueprint.json` | **REPORTED** | Batas kueri `250`/`600`/`25`, `stateHash`, dan allowlist `hasOnly(...)` terlihat di source; lint `firestore.rules` dan uji build akan diverifikasi ulang. |
| Lifecycle & Disposal WebGL 3D (`Avatar3D`, `SukmaWorld3D`, `RobloxPodium3D`) | `src/components/RobloxAvatar3D.tsx`, `src/components/SukmaWorld3D.tsx`, `src/components/RobloxPodium3D.tsx` | **VERIFIED (Dengan 1 Temuan Unmount)** | `Avatar3D` & `SukmaWorld3D` membuang seluruh geometri/material/renderer saat unmount; di `RobloxPodium3D.tsx`, `stageGroupRef.current` dibuang saat rebuild tetapi belum dibuang pada cleanup unmount Effect 1. |
| Sinkronisasi Dokumen (`DATA_COMPATIBILITY.md`, `TEST_RESULTS.md`, `README.md`) | `docs/implementation/*` | **FAILED (Drift Dokumen)** | `DATA_COMPATIBILITY.md` masih menyebut `69` item toko (seharusnya `82`), `TEST_RESULTS.md` header masih `v.0.11.1-Hardening`, dan `README.md` berhenti di Phase 5. |

---

## 2. Daftar Risiko, Kekurangan & Lingkup Pengujian Phase 6

### 2.1 Temuan Nyata yang Memerlukan Tindakan Minimal
1. **[KEAMANAN] Kebocoran Field Rahasia di `PATCH /api/parent/students/:id` (`server.ts:2892`)**: Respons endpoint masih menyertakan `parentStudents: publicStudents` tanpa `stripSecretStudentFields`, sehingga berpotensi memaparkan `lockToken`, `recoveryPinHash`, dan `recoveryPinSalt` siswa lain kepada akun `Parent` yang sah. **Perbaikan minimal:** ganti `parentStudents: publicStudents` menggunakan `stripSecretStudentFields` (terbatasi sesuai otorisasi aktor) dan pastikan `results` ikut tersaring untuk peran `parent`.
2. **[WEBGL RESOURCE] Cleanup `stageGroupRef` saat Unmount di `RobloxPodium3D.tsx`**: Effect 1 unmount membersihkan `stagePlate`, `frontTrim`, `stepBlock`, `disposeStudio()`, dan `renderer.dispose()`, namun belum memanggil `disposeObject3D(stageGroupRef.current)` ketika komponen unmount langsung dari leaderboard. **Perbaikan minimal:** bersihkan `stageGroupRef.current` di cleanup unmount Effect 1 sebelum `disposeStudio()` dan `renderer.dispose()`.
3. **[DOKUMENTASI] Drift Versi & Jumlah Item Toko (`docs/implementation/`)**: Perbarui `DATA_COMPATIBILITY.md` (`82` item), `TEST_RESULTS.md`, `CHANGELOG.md`, `README.md`, serta `walkthrough.md`.

### 2.2 Keterbatasan Lingkungan Uji
- Biner headless browser (`chromium`, `google-chrome`, `playwright`) tidak tersedia pada kontainer. Oleh karena itu uji visual WebGL 3D (canvas R15 Putra/Putri, framing kamera podium, SUKMA WORLD 3D) dan klik DOM browser nyata akan dicatat jujur sebagai **`NOT RUN` / `NOT VERIFIED`**, disertai daftar verifikasi manual untuk dijalankan pada Preview UI AI Studio.

---

## 3. Matriks Pengujian Phase 6

1. **Verifikasi Statis & Dependensi**:
   - `npm run lint` (`tsc --noEmit`)
   - `npm run build` (Vite production bundle)
   - `npx eslint firestore.rules`
   - `bun audit` (audit dependensi keamanan)
2. **Verifikasi Unit / Kontrak Data (`npx tsx`)**:
   - Paritas penuh `SHOP_CATALOG` + `FREE_AVATAR_OPTIONS` (`82` item toko) vs `server.ts`.
   - Kalkulasi `getLevelInfo` pada `11.000`, `11.095`, `15.420` XP untuk `sd-4` & `smp-8` + `computeFairSubjectXpSummary`.
   - `filterCmsForPublic` menyaring `draft`/`archived` & `validateMediaUrl` menolak `javascript:`/`data:text/html`.
   - `syncStudentsAndResultsByUsername` menjaga `recoveryPinSalt`/`recoveryPinHash` & isolasi `stu-ferry`.
3. **Verifikasi Regresi HTTP, Multi-Jenjang & RBAC Security PoC (`http://127.0.0.1:3000`)**:
   - Menggunakan salinan cadangan atomik `/tmp/phase6_data_backup` dengan `trap` pemulihan otomatis & verifikasi SHA-256 pasca-uji.
   - **Publik & Multi-Jenjang**: Rute SPA, `/api/students` (`17`, 0 secret), `/api/results` (`462`), `/api/leaderboard/all?grade=sd-4` vs `smp-8`, `/api/cms/public`, `/api/sunday-event/status`, `/api/friday-drop/status`.
   - **Negative Security PoC**: header spoofing `x-parent-portal: 1` (`401`), `/api/ai/motivation` anonim (`401`), CORS preflight asing (`403`), takeover `confirmSync` anonim (`403 recovery_required`), token HMAC palsu (`401`), developer unlock salah (`403`).
   - **RBAC End-to-End & CMS**: Isolasi `Parent` (anak terhubung `200`, anak lain & ekspor lintas anak `403`, Admin CMS `403`, dan verifikasi pasca-fix `PATCH /api/parent/students/:id` bebas `lockToken`/`recoveryPinHash`), Isolasi `Teacher` (kelas/mapel ditugaskan `200`, lintas kelas & semua mutasi ekonomi/akun/CMS/config `403`, paket CRUD own-class `200` & cross-grade `403`), `Admin` (validasi media `400`, CMS 6 tipe soal & filter publik, CSV preview & conflict `409` -> apply `200`).
   - **Regresi Transaksi & PIN**: Toko `clientTxId` idempotency, blokir SMP beli item SD (`403`), replay `POST /api/results` (`idempotentReplay: true`), Recovery PIN set/verify/reject wrong PIN (`403`/`400`/`200`).
