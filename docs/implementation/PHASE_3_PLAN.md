# PHASE 3 PLAN — QUIZ & EXAM ARENA (ARENA SUKMA & ARENA SAINS)

> **Fase:** Phase 3 — Quiz & Exam Arena  
> **Versi Target:** `v.0.9.0-Phase3`  
> **Tanggal Perencanaan:** 03 Desember 2026  
> **Prinsip Utama:** Pengembangan inkremental di atas fondasi Phase 1 (Game Lobby) dan Phase 2 (SUKMA WORLD + SUKMA Academy) tanpa rewrite besar-besaran, menjaga seluruh fitur eksisting serta kompatibilitas `firestore.rules`, `data/*.json`, dan `public/assets/aistudio/*`.

---

## 1. Hasil Audit Kode Eksisting (Pra-Implementasi)

Sebelum menulis kode Phase 3, dilakukan pemeriksaan menyeluruh pada seluruh modul inti:

1. **Rute & Entry Flow (`src/App.tsx`)**:
   - Rute aktif: `/`, `/dunia` (`/world`), `/academy?sub=...`, `/pantau` (`/orangtua`), `/event-minggu`, `/misi-jumat`, serta `/<subjectId>` (14 Mapel SD + 4 Modul SMP Kelas 8).
   - `buildCmsQuestionsForSubject` sudah menggabungkan soal kustom status `published` dari `cmsStore.questions`.
   - Gap: `/academy` belum mendukung parameter `topic=` untuk deep-link langsung ke topik rekomendasi saat anak lemah di hasil kuis; belum ada flush otomatis antrean hasil gagal-sinkron lokal.

2. **Mesin Kuis & Soal (`src/components/QuizSession.tsx`, `src/types/quiz.ts`)**:
   - Sudah mendukung **6 tipe soal terverifikasi**: `pilihan_ganda`, `pilihan_ganda_kompleks`, `benar_salah`, `menjodohkan`, `isian`, `uraian_panduan`, plus `VisualAidDiagram` dan `videoScene` 3D (SMP 8).
   - Gap per mode:
     - `Practice Mode`, `Challenge Mode`, `Exam Simulation`, dan `Boss Challenge` sebelumnya berbagi alur bermain yang nyaris identik (hanya timer untuk `exam` dan `hasHearts` untuk `challenge`/`boss`).
     - **Mode Latihan (`practice`)**: belum memiliki filter per bab/topik (`selectedTopic`), belum ada opsi *Pembahasan Langsung* vs *Pembahasan di Akhir Sesi*, dan layar akhir belum menautkan `weakTopics` langsung ke topik materi di `SukmaAcademy`.
     - **Mode Simulasi Ujian (`exam`)**: belum ada panel instruksi/briefing pra-ujian formal (dari paket `cms.examSchedules` atau konfigurasi KKM), `50:50` & `Petunjuk` masih terbuka saat ujian, `hasHearts` masih aktif jika tidak di-override pada `pos-1..3`, belum ada navigasi bebas antar-nomor soal + penanda `Ragu-ragu`, belum ada modal konfirmasi kumpulkan ujian, dan pembahasan langsung terbuka per nomor padahal ujian formal seharusnya menahan kunci & pembahasan hingga ujian dikumpulkan.
     - **Sesi Aktif & Antrean Sinkron (`PLAYING` → `FINISHED`)**: tombol kembali (`X`) langsung meninggalkan sesi tanpa konfirmasi; ketika koneksi gagal atau endpoint 5xx saat `POST /api/results`, kode sebelumnya memanggil `onResultSaved(localRecord)` secara diam-diam tanpa antrean *retry* yang aman dengan ID sesi yang sama.

3. **Misi Harian/Mingguan & Event Spesial (`src/utils/quests.ts`, `src/components/StudentArena.tsx`, `src/components/RewardsGiftModal.tsx`, `src/data/sundayEvent.ts`, `src/data/fridayDrop.ts`)**:
   - Sudah memiliki siklus harian (`YYYY-MM-DD`) dan mingguan (`week-YYYY-MM-DD` WIB), `claimedQuests`, `claimedQuestRewards`, Event Minggu (`06:00–17:00 WIB`), dan Misi Jum'at (`00:00–23:59 WIB`).
   - Gap:
     - `QuestItem` belum menampilkan waktu mulai/berakhir WIB, status eksplisit (`Belum Dimulai`, `Berlangsung`, `Selesai`, `Kedaluwarsa`, `Diklaim`), dan **Riwayat Tantangan** lintas siklus sebelumnya.
     - `cms.gameSettings.dailyQuestBonusMultiplier` dan `cms.gameSettings.sundayMaxCoins` tersimpan di CMS tetapi belum diteruskan secara konsisten ke `evaluateQuests()`, endpoint `POST /api/students/:id/quests/claim`, `/api/sunday-event/status`, dan `/api/results`.
     - `Event Spesial` belum menampilkan ringkasan aturan + **Riwayat Hasil Event** langsung di hub/sesi event.

4. **Keamanan Backend & Anti-Farming (`server.ts`, `firestore.rules`)**:
   - `firestore.rules:97-147` menerapkan allowlist ketat `hasOnly(...)` pada `/results/{resultId}` (`coinsEarned <= 2000`, `xpCappedReason` dalam `['none','stage_claimed','subject_completed']`, `coinsCappedReason` dalam `['none','repeat_stage_no_farm','event_cap_5000']`, `levelId` dalam `['pos-1','pos-2','pos-3','pos-4','boss','komplit']`).
   - **Celah ditemukan di `POST /api/results` (`server.ts:3105`)**: belum ada pemeriksaan *replay idempotency* berdasarkan `body.id`. Jika klien melakukan *retry* (manual maupun otomatis setelah timeout jaringan) dengan `result.id` yang sama sementara server sebenarnya sudah sempat menyimpan di percobaan pertama, server berpotensi mengkreditkan `coinsEarned` dan menambahkan duplikat ke `results.json`.

---

## 2. Arsitektur Solusi Phase 3

### A. Empat Mode Jelas di Quiz & Exam Arena (`QuizSession.tsx`)
1. **Mode 1 · Latihan (`practice`)**:
   - Filter bab/topik (`Semua Topik` atau chip topik per kisi-kisi/CMS) sebelum mulai.
   - Saklar *Waktu Pembahasan*: `Langsung per Soal` (default) atau `Kumpulkan di Akhir Sesi`.
   - Tanpa nyawa hati (`hasHearts = false`), ramah pengulangan, 0 farming XP/koin berlebih.
   - Layar selesai menampilkan **Rekomendasi Materi & Tautan ke SUKMA Academy** berdasarkan `weakTopics` (`findAcademyTopicForWeakTopic` → `/academy?sub=...&topic=...`).
2. **Mode 2 · Tantangan Harian/Mingguan (`StudentArena.tsx`, `RewardsGiftModal.tsx`, `quests.ts`)**:
   - Menambahkan jendela waktu WIB eksplisit (`startsAt`, `endsAt`, `windowLabel`), status eksplisit (`not_started | in_progress | completed | expired | claimed`), serta indikator pengali bonus dari CMS (`dailyQuestBonusMultiplier`, 1×–3×).
   - Menambahkan **Tab Riwayat Tantangan** pada panel Misi Harian & Mingguan dan ringkasan di Peti Hadiah agar siswa melihat klaim siklus hari/minggu sebelumnya dan kompensasi historis.
   - Klaim tetap idempoten 1× per siklus di server (`POST /api/students/:id/quests/claim`) menggunakan `claimedQuests` & `claimedQuestRewards`.
3. **Mode 3 · Simulasi Ujian (`exam`)**:
   - **Briefing Pra-Ujian Formal**: menampilkan paket ujian CMS aktif (`cmsStore.examSchedules` untuk mapel & jenjang) jika ada atau konfigurasi standar (jumlah soal, durasi menit, target KKM, opsi *Pembahasan Pasca-Ujian*).
   - **Aturan Ujian Formal**: menonaktifkan *power-up* (`50:50` & `Petunjuk` disembunyikan), menonaktifkan batas nyawa hati (`hasHearts = false`), dan menahan pembahasan saat menjawab.
   - **Workspace Ujian Interaktif**: mendukung **Peta Navigasi Nomor Soal** (`Dijawab`, `Ditandai Ragu-ragu`, `Belum Dijawab`), tombol `Sebelumnya / Berikutnya`, tombol `Tandai Ragu-ragu`, timer hitung mundur WIB/detik, serta **Modal Konfirmasi Kumpulkan Ujian** (memperingatkan jika masih ada nomor kosong atau ditandai).
   - **Penilaian Akhir & Review**: menilai seluruh tipe soal sekaligus saat dikumpulkan/waktu habis, lalu menampilkan **Pembahasan Lengkap Pasca-Ujian** (jika diizinkan paket ujian) serta analisis kekuatan/kelemahan yang terhubung ke SUKMA Academy.
4. **Mode 4 · Event Spesial (`event-minggu` & `misi-jumat` + `boss`)**:
   - Menampilkan kartu status jendela waktu WIB, aturan/syarat badge, kuota koin (`cms.gameSettings.sundayMaxCoins`), target skor minimal, dan **Riwayat Hasil Event** milik siswa.
   - Aturan validasi hadiah tetap sepenuhnya berada di server.

### B. Keandalan Sinkronisasi, Konfirmasi Server & Antrean Retry (`src/utils/pendingSyncQueue.ts`)
- Saat kuis berakhir, UI menampilkan status eksplisit **`Menunggu Konfirmasi Server...`** sebelum menganggap koin/XP final.
- Jika jaringan terputus / timeout / HTTP 5xx:
  - Payload disimpan di `localStorage` (`kisi4_pending_results_v1`) dengan **`result.id` yang persis sama**.
  - UI menampilkan status **`Tersimpan Lokal · Belum Tersinkron`** (tidak menipu pengguna seolah sudah masuk server) dan tombol **`Kirim Ulang (Retry)`**.
  - Ketika koneksi pulih (`window` `online` event) atau `loadBackendState()` berjalan, `App.tsx` melakukan *auto-flush* antrean secara berurutan ke `POST /api/results`.
- Selama sesi `PLAYING`: tombol kembali (`X`) membuka **Modal Konfirmasi Keluar Sesi**, dan progres aktif dicadangkan sementara ke `sessionStorage` (`kisi4_quiz_draft_v1`) agar refresh tidak sengaja menawarkan pemulihan **"Lanjutkan Sesi Terakhir"**.

### C. Idempotency & Pengkabelan CMS Settings (`server.ts`)
- **`POST /api/results`**: pemeriksaan awal `existingResults.find((r) => r.id === incomingId && ...)` sebelum mengkreditkan koin/XP atau mengubah `results.json`, mengembalikan `idempotentReplay: true` dengan `savedResult` dan profil terbaru secara aman.
- **`dailyQuestBonusMultiplier` & `sundayMaxCoins`**: dibaca dari `readCmsStore().gameSettings` pada endpoint quest claim, Sunday event status, dan `/api/results` (clamped tetap aman terhadap batas `firestore.rules` `coinsEarned <= 2000` per sesi).

---

## 3. Daftar File yang Dimodifikasi / Ditambahkan

| File | Jenis Perubahan | Tujuan |
| :--- | :--- | :--- |
| `docs/implementation/*` | Baru (7 file) | Rencana, progress, kompatibilitas, laporan uji, changelog, laporan akhir Phase 3 |
| `src/types/platform.ts` | Modifikasi ringan | Metadata opsional jendela/status quest, `QuestHistoryEntry`, opsi paket ujian CMS |
| `src/utils/quests.ts` | Modifikasi | Waktu mulai/akhir WIB, status, `dailyBonusMultiplier`, `getQuestHistory` |
| `src/data/academyData.ts` | Modifikasi | Helper `findAcademyTopicForWeakTopic` untuk tautan balik materi |
| `src/data/sundayEvent.ts` | Modifikasi | Parameter opsional `maxDailyCoins` berbasis CMS |
| `src/utils/pendingSyncQueue.ts` | Baru | Antrean sinkron lokal + helper pemulihan draft sesi kuis |
| `server.ts` | Modifikasi terarah | Replay idempotency `POST /api/results`, koneksi `dailyQuestBonusMultiplier` & `sundayMaxCoins` |
| `src/components/ContentStudioModal.tsx` | Modifikasi ringan | Kontrol `dailyQuestBonusMultiplier` & opsi `questionCount` / `showExplanationAfter` paket ujian |
| `src/components/SukmaAcademy.tsx` | Modifikasi ringan | Dukungan `initialTopicId` untuk deep-link langsung dari rekomendasi hasil kuis |
| `src/components/StudentArena.tsx` | Modifikasi | Tampilan waktu WIB/status/multiplier Misi + Tab Riwayat Tantangan + error feedback |
| `src/components/RewardsGiftModal.tsx` | Modifikasi | Status, jendela waktu, multiplier badge pada daftar misi siap klaim |
| `src/components/QuizSession.tsx` | Modifikasi inti | 4 mode terstruktur penuh (Latihan + filter topik + Academy link, Simulasi Ujian formal nav/flag/confirm/post-review, Event Spesial rules/history, Sync retry + exit confirm) |
| `src/App.tsx` | Modifikasi | Parsing `/academy?sub=...&topic=...`, auto-flush `pendingSyncQueue`, meneruskan `cmsStore` & callback |
| `public/sw.js` | Modifikasi ringan | Naikkan versi cache shell ke `arena-sukma-shell-v10` |

---

## 4. Rencana Verifikasi Nyata (`TEST_RESULTS.md`)
1. `npm run build` (`vite build`) & TypeScript check (`npx tsc --noEmit`).
2. `npm run lint` (`eslint`).
3. Uji API langsung terhadap server port `3000`:
   - Route SPA (`/`, `/matematika`, `/dunia`, `/academy`, `/pantau`, `/event-minggu`, `/misi-jumat`, `/smp8-biologi-sel`).
   - API data (`/api/config`, `/api/students`, `/api/results`, `/api/cms/public`, `/api/learning/state?all=1`, `/api/sunday-event/status`, `/api/friday-drop/status`).
   - Uji fungsi domain & logika mode (evaluasi 6 tipe soal, XP 1×/Mapel, quest bonus multiplier, replay idempotency `POST /api/results`, quest claim idempotency) dengan *backup/restore* atau akun uji terisolasi yang dibersihkan penuh sesudah tes agar `data/*.json` baseline tetap utuh.
