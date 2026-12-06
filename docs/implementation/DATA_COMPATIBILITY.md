# Data Compatibility & Sync Architecture — ARENA SUKMA (Phase 6 Verified)

> **Berlaku Mulai:** `v.0.11.4-Phase6` (`05 Desember 2026`, verifikasi penuh Phase 1–6)  
> **Baseline Data Terpadu:** `05 Desember 2026 · 12:31 WIB` (`17 Siswa Publik + 1 Profil Developer Terisolasi stu-ferry`, `462 Sesi Kuis`, `backup-kisi4-2026-12-05_e1e1896a.json` & `rapor-belajar-kelas4-2026-12-05_91ec6242.csv`)  
> **Dokumen Skema Terkait:** `firebase-blueprint.json`, `firestore.rules`, `server/usernameSync.ts`, `server/rbac.ts`, `server/cmsValidation.ts`, `src/services/firebaseClient.ts`

---

## 1. Jaminan Kompatibilitas Mundur (Phase 1 -> Phase 2 -> Phase 3 -> Phase 4 -> Phase 5 -> Phase 6)

Seluruh perubahan dari **Phase 3** hingga **Phase 6** dirancang **100% kompatibel mundur** terhadap:
- `data/students.json` & koleksi Cloud Firestore `/students/{studentId}`
- `data/results.json` & koleksi Cloud Firestore `/results/{resultId}`
- `data/learning.json` & koleksi Cloud Firestore `/learning/{studentId}`
- `data/cms.json` (`CmsStore`) & `data/config.json` (`ParentConfig`)
- Portable Passport `localStorage` (`kisi4_passport_v1`)
- Seluruh aset baseline `public/assets/aistudio/*`

---

## 1A. Pembaruan Kompatibilitas & Isolasi Phase 5–6 (`v.0.11.0` – `v.0.11.4-Phase6`)

1. **Integrasi Baseline `2026-12-05`**:
   - `server/usernameSync.ts` menyinkronkan `backup-kisi4-2026-12-05_e1e1896a.json` dan `rapor-belajar-kelas4-2026-12-05_91ec6242.csv` (`17` siswa publik, `462` sesi kuis unik terdeduplikasi, `Hafizah` `11.685` koin / `11.095` XP dengan `av_pet_dragon_fire` aktif, serta menjaga profil `stu-ferry` terisolasi dari daftar dan peringkat publik) dan tetap melestarikan `recoveryPinSalt` + `recoveryPinHash`.
2. **Pemisahan `data/rbac.json` dari Skema Firestore Siswa/Hasil**:
   - Akun portal (`parent` | `teacher` | `admin`), hash `scryptSync` + salt, daftar kelas/rombel (`classes`), penugasan `linkedStudentIds` / `assignedClassIds` / `assignedSubjectIds`, serta `auditLogs` disimpan eksklusif di `data/rbac.json` di server.
   - **Tidak ada satu pun field baru** yang ditambahkan ke `StudentProfileRecord` maupun `QuizResultRecord` (kustomisasi Putra/Putri memakai suffix `_f` pada `avatar3d.skinTone`), sehingga aturan `hasOnly(...)` pada `firestore.rules` untuk `/students`, `/results`, `/learning`, dan `/configs` tetap 100% lolos tanpa `PERMISSION_DENIED`.
3. **Perluasan Kompatibel Mundur `data/cms.json` (`CmsStore` v2)**:
   - Seluruh field lama (`customChapters`, `customQuestions`, `examSchedules`, `quests`, `settings`, `sundayMaxCoins`, `dailyQuestBonusMultiplier`) tetap utuh dan terbaca otomatis.
   - Penambahan opsional meliputi `academicYears`, `educationLevels`, `curricula`, `academicClasses`, `customSubjects`, `semesters`, `subChapters`, `topics`, metadata `status` (`draft | published | archived`), `order`, `mediaUrl`/`mediaCaption`/`linkedPackageId`, dukungan penuh 6 tipe soal (`pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan` + `matchingPairs`, `isian`, `uraian_panduan` + `modelAnswer`/`rubricKeywords`), serta aturan paket ujian (`questionIds`, `maxAttempts`, `startsAtWib`, `endsAtWib`).
   - Endpoint publik siswa `GET /api/cms/public` menyaring habis item `draft` maupun `archived` langsung di server.
4. **Penghapusan Header Spoofing & Perlindungan `lockToken` / PIN Hash**:
   - Seluruh endpoint manajemen, ekspor/impor, dan CMS wajib memakai `Authorization: Bearer <portalToken>` terverifikasi oleh `server/rbac.ts` (atau verifikasi ID token Firebase), bukan lagi header statis `x-parent-portal: 1`.
   - Field rahasia `lockToken`, `recoveryPinHash`, dan `recoveryPinSalt` tidak pernah dikembalikan pada `/api/students`, `/api/parent/students`, `PATCH /api/parent/students/:id` (diperketat pada Phase 6), maupun `/api/portal/*`.

---

## 2. Kepatuhan Ketat `firestore.rules` (v2)

Aturan keamanan Cloud Firestore (`firestore.rules`) memvalidasi allowlist ketat `hasOnly(...)`:
1. **`/students/{studentId}` allowlist**:  
   `id`, `name`, `usernameKey`, `ownerUid`, `coins`, `totalCoinsEarned`, `shopDiscountSaved`, `totalXp`, `unlockedItems`, `equippedAccessory`, `equippedFrame`, `avatar3d`, `clearedLevels`, `achievements`, `gradeId`, `gradeLocked`, `createdAt`, `serverCreatedAt`, `serverUpdatedAt`.
2. **`/results/{resultId}` allowlist**:  
   `id`, `studentId`, `studentName`, `ownerUid`, `subjectId`, `subjectTitle`, `mode`, `levelId`, `levelTitle`, `score`, `correctCount`, `totalGraded`, `stars`, `xpEarned`, `baseXpAttempted`, `xpStatus`, `xpCappedReason`, `coinsEarned`, `coinsCappedReason`, `improvementDelta`, `rankingPoints`, `maxStreak`, `durationSeconds`, `weakTopics`, `strongTopics`, `uraianCount`, `completedAt`, `serverCreatedAt`, `serverUpdatedAt`.
3. **Ketentuan Phase 4–6**:
   - **Tidak ada field non-allowlist baru** yang ditambahkan ke `StudentProfileRecord` (`data/students.json`) maupun `QuizResultRecord` (`data/results.json`). Dengan demikian, sinkronisasi otomatis ke Cloud Firestore tetap lolos tanpa penolakan `PERMISSION_DENIED`.
   - **`POST /api/students/:id/avatar/save`** hanya memperbarui `avatar3d` dan `equippedFrame` yang memang sudah menjadi bagian allowlist `/students/{studentId}`.

---

## 3. Penambahan Skema & Penyimpanan Phase 4 (Non-Breaking)

1. **`data/shop-transactions.json` & `ShopTransactionRecord` (`src/types/quiz.ts`)**:
   - Menyimpan bukti riwayat transaksi Toko Koin di sisi server terpisah (`id`, `clientTxId`, `studentId`, `itemId`, `itemName`, `slot`, `avatarPart`, `rarity`, `originalPrice`, `discountPct`, `paidPrice`, `savedCoins`, `balanceBefore`, `balanceAfter`, `status`, `createdAt`) maksimal `2.500` catatan terbaru.
   - Dipisahkan dari `data/students.json` agar dokumen siswa tetap ringkas, cepat disinkronkan, dan kompatibel penuh dengan aturan Firestore.
2. **Idempotency `clientTxId` pada `POST /api/students/:id/shop/buy`**:
   - Setiap dialog konfirmasi pembelian di `CoinShopModal.tsx` menghasilkan `clientTxId` deterministik per sesi konfirmasi.
   - Bila request yang sama terkirim ulang akibat *double-tap* atau gangguan jaringan, server mengembalikan `{ idempotentReplay: true, transaction, student }` tanpa memotong saldo koin dua kali.
3. **Penambahan Skema Opsional Phase 3 (Tetap Terjaga)**:
   - `QuestItem` (`startsAt`, `endsAt`, `windowLabel`, `status`, `bonusMultiplier`), `CmsExamScheduleItem` (`questionCount`, `showExplanationAfter`), serta antrean lokal `kisi4_pending_results_v1` dan draft sesi `kisi4_quiz_draft_v1`.

---

## 4. Aturan Privasi, Keadilan & Keamanan Server (`server.ts`)

- **Isolasi Developer & Rahasia**: `stu-ferry` (`isDeveloper: true`) tidak pernah muncul di `/api/students`, `/api/results`, maupun `/api/leaderboard/*`, dan field `lockToken`, `recoveryPinHash`, serta `recoveryPinSalt` selalu disaring dari respons publik maupun portal melalui `stripSecretStudentFields`.
- **Validasi Kepemilikan Avatar Atomik (`/avatar/save`)**: Server memverifikasi seluruh slot terhadap `FREE_AVATAR_VALUES`, `SHOP_ITEM_META`, daftar `unlockedItems` siswa, serta larangan item SD-only (`tierOnly: 'sd'`) bagi akun SMP (`smp-8`).
- **Otorisasi Endpoint Riwayat & Toko**: `GET /api/students/:id/shop/history`, `POST /api/students/:id/shop/buy`, `POST /api/students/:id/shop/equip`, dan `POST /api/students/:id/avatar/save` seluruhnya wajib lolos `isAuthorizedForStudent(req, student)` (atau otorisasi terlingkup pada endpoint masing-masing).
- **Paritas Katalog Klien ↔ Server**: Seluruh `82` item pada `SHOP_CATALOG` (`src/data/shopCatalog.ts`) dan `54` opsi gratis (`FREE_AVATAR_OPTIONS`) terverifikasi cocok 100% dengan `SHOP_ITEM_META` & `FREE_AVATAR_VALUES` di `server.ts`.
