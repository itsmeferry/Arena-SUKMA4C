# Phase 5 Progress Tracker — Parent Portal, Teacher Portal & Admin Content Studio

> **Versi:** `v.0.11.0-Phase5`  
> **Status:** `Selesai & Terverifikasi (Tahap 0–6 Selesai)`  
> **Pembaruan Terakhir:** `05 Desember 2026`

| Tahap | Lingkup Pekerjaan | Status | Catatan Fakta |
| :--- | :--- | :---: | :--- |
| 0 | Audit codebase & integrasi baseline `2026-12-05` | ✅ Selesai | `17` siswa publik (`Hafizah` 11.685 koin / 11.095 XP, `av_pet_dragon_fire` aktif) + `1` profil developer terisolasi `stu-ferry`, `462` sesi CSV/JSON tervalidasi; `server/usernameSync.ts` diupdate ke `2026-12-05`. |
| 1 | Penyusunan `PHASE_5_PLAN.md` | ✅ Selesai | Desain RBAC 3 peran portal (`Parent`, `Teacher`, `Admin`), endpoint terisolasi, CMS terstruktur 6 tipe soal, dan isolasi `firestore.rules` terdokumentasi. |
| 2 | Backend RBAC, Session Auth, Scoped Parent/Teacher/Admin APIs (`server/rbac.ts`, `server/portalRoutes.ts`, `server.ts`) | ✅ Selesai | Token sesi HMAC-SHA256 + hash `scryptSync` + verifikasi Firebase ID Token; spoof header `x-parent-portal: 1` ditolak (`401`); `/api/cms/public` hanya merilis item `published`. |
| 3 | Perluasan Skema CMS, Validasi Media, Import/Export Dry-Run (`src/types/platform.ts`, `server/cmsValidation.ts`) | ✅ Selesai | 6 tipe soal penuh, struktur akademik dinamis, validasi URL media (`https://`/`http://`/`/assets/`), dry-run impor CSV/JSON dengan `rowErrors`, deteksi duplikat, dan konfirmasi overwrite eksplisit (`409` -> `200`). |
| 4 | UI Portal SaaS Bersih (`PortalAuthGate.tsx`, `ParentPortalView.tsx`, `TeacherPortalView.tsx`, `AdminContentStudioView.tsx`, `ParentHub.tsx`) | ✅ Selesai | Sidebar workspace bersih, pemisahan rute `/pantau`, `/orangtua`, `/guru`, `/admin`, kontrol akses ketat per peran, tanpa status log telemetri maupun secret hardcoded di klien. |
| 5 | Integrasi Konsumsi CMS Published ke `SukmaAcademy.tsx`, `QuizSession.tsx`, `academyData.ts`, `CoinShopModal.tsx`, `ContentStudioModal.tsx`, `App.tsx`, `public/sw.js` | ✅ Selesai | Bab urut `order` + `mediaUrl`/`mediaCaption` + tautan paket; 6 tipe soal `QuizSession`; jendela jadwal WIB `startsAtWib`–`endsAtWib`, `questionIds`, batas `maxAttempts`; `sw.js` ke `arena-sukma-shell-v12`. |
| 6 | Uji Build, Lint, API RBAC/CMS, & Regresi Phase 1–4 + Pembaruan Dokumen | ✅ Selesai | `compile_applet` & `lint_applet` (`tsc --noEmit`) lulus `0` error; seluruh uji HTTP RBAC/CMS/Import/Regresi lulus & checksum SHA-256 `data/*.json` dipulihkan 100% identik; seluruh dokumen `docs/implementation/` diperbarui. |
