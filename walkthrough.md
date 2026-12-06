# Security Summary

This walkthrough summarizes the security hardening, data integrity safeguards, dependency assessment, and Phase 6 regression verification across **ARENA SUKMA** and **ARENA SAINS** (`v.0.11.4-Phase6`).

## Key Safeguards Implemented

1. **Account Lock & Recovery PIN Protection**
   - Unauthenticated `confirmSync` bypasses for existing student profiles are blocked on both `POST /api/students` and `POST /api/students/sync-username`.
   - Switching devices on an existing locked student profile requires either a matching device `lockToken`, a verified 4–6 digit Recovery PIN (hashed with `scryptSync` and a unique random salt per student), or an authorized restore link / override from the Parent/Admin portal.
   - Public endpoints (`GET /api/students`, leaderboard, portal student overviews) and `PATCH /api/parent/students/:id` (hardened in Phase 6 to filter and strip `parentStudents` by actor scope) never expose `lockToken`, `recoveryPinHash`, or `recoveryPinSalt`.

2. **Portal Authentication & In-Memory Token Discipline**
   - Legacy disk secret storage (`data/.portal-secret`) is removed automatically on server startup; session signing uses `PORTAL_AUTH_SECRET` from environment variables or a fresh ephemeral secret per process.
   - Local username/passcode portal tokens are held only in JavaScript memory (`portalAuth.ts`) rather than written to `sessionStorage`, while Google SSO relies on live Firebase ID tokens verified server-side.
   - Admin JSON snapshot downloads omit student device lock tokens by default unless explicitly opted in.

3. **Server-Side Authorization & Origin Control**
   - `POST /api/ai/motivation` requires a valid student lock token (`x-student-token`) or portal Bearer token and applies per-caller rate limiting.
   - All Parent, Teacher, and Admin portal endpoints enforce verified Bearer authentication and role scoping (`401`/`403`), rejecting legacy `x-parent-portal` header spoofing, blocking Teacher access to student economy/account mutations, and isolating `sd-4` vs `smp-8` tiers.
   - Express CORS enforces an explicit origin allowlist, rejecting disallowed `OPTIONS` preflight requests with `403` and withholding `Access-Control-Allow-Origin` headers for untrusted origins.

4. **Atomic File Persistence, Firestore Quota & WebGL Resource Hygiene**
   - JSON store writes (`students`, `results`, `learning`, `cms`, `config`, `rbac`, `shop-transactions`, `deleted-students`) use atomic write-to-temp-file plus rename (`server/atomicFs.ts`) to prevent partial writes or file corruption.
   - Firestore client queries in `firebaseClient.ts` enforce explicit document `limit(...)` bounds (`250` for students/learning, `600` for results, `25` for configs).
   - Auto-sync in `App.tsx` tracks cleared levels, unlocked items, achievements, academy topics, and claimed quests inside `stateHash` and caches portal role verification once per signed-in user UID to avoid repeated `403` cloud-merge calls.
   - `RobloxPodium3D.tsx` was updated in Phase 6 to also dispose `stageGroupRef.current` meshes, textures, and child rigs on unmount before `renderer.dispose()`.

5. **Dependency Audit & Tradeoffs**
   - `bun audit` surfaced `11` transitive advisories: `@grpc/grpc-js` (under `firebase > @firebase/firestore-compat`), `websocket-driver` (under `firebase > @firebase/database-compat`), and `cross-spawn` / `minimatch` (under dev tooling `eslint`, with `cross-spawn` affecting Windows batch execution). None of the vulnerable code paths (`@grpc/grpc-js` gRPC server, Realtime Database, Windows batch spawning) are invoked by the Linux Express/Vite runtime.
   - Headless browser UI automation (`chromium`/`playwright`) is not available in this container environment; UI modules and WebGL lifecycle fixes were verified via TypeScript compilation, Vite bundling, ESLint rules checks, and `41` live HTTP server tests.

---

## PoC Verification

All checks below were executed against the restarted Express + Vite server on `http://127.0.0.1:3000`, `firestore.rules`, `src/utils/leveling.ts`, `server/cmsValidation.ts`, and `src/data/shopCatalog.ts` with atomic backup and SHA-256 baseline verification of `data/*.json`.

| Check | Target / Scenario | Observed Result | Status |
| :--- | :--- | :--- | :---: |
| Legacy Secret Removal | `fs.existsSync('data/.portal-secret')` | `false` (removed automatically on server startup) | **PASS** |
| Sensitive Field Redaction | `GET /api/students` & `PATCH /api/parent/students/:id` | `GET` returns `17` public students with `0` secrets; `PATCH` returns scoped `parentStudents` (`1` child) with `0` `lockToken`/`recoveryPinHash`/`recoveryPinSalt` | **PASS** |
| Account Takeover & PIN Flow | `POST /api/students` (`initialRecoveryPin`) & `POST /api/students/sync-username` | Unauthenticated `confirmSync` rejected `403`; PIN-protected resume enforces `401 pin_required`, rejects wrong PIN `403 pin_invalid`, accepts valid/updated PIN `200` | **PASS** |
| AI Endpoint & Forged Bearer | `POST /api/ai/motivation` (no auth), `GET /api/portal/auth/me` (forged token), wrong `/api/developer/unlock` | Rejected with `401`, `401`, and `403` respectively | **PASS** |
| CORS Allowlist Enforcement | `OPTIONS` & `GET /api/students` with `Origin: https://evil.example` vs `http://127.0.0.1:3000` | Untrusted `OPTIONS` `403` (`ACAO: NONE`), `GET` `ACAO: NONE`; local `GET` returns `ACAO: http://127.0.0.1:3000` | **PASS** |
| Portal & RBAC Guards (`41/41`) | Spoofed `x-parent-portal: 1`, `Parent` cross-child access, `Teacher` cross-class & economy mutations, `Admin` invalid `mediaUrl` | Spoof `401`; `Parent` unlinked child/export/CMS `403`; `Teacher` SD class/economy/shop/delete/CMS/config `403` while own SMP package CRUD `200`; `javascript:alert(1)` rejected `400` | **PASS** |
| Multi-Grade & Idempotency | `leaderboard/all?grade=sd-4` (`16`) vs `smp-8` (`1`), SMP buying SD item, SMP->SD grade switch, Shop & Quiz replay | Tiers isolated; SMP->SD item/switch `403`; `clientTxId` & `POST /api/results` replays return `idempotentReplay: true` | **PASS** |
| Catalog Parity, Leveling & Rules | `SHOP_CATALOG` (`82`) & `FREE_AVATAR_OPTIONS` (`54`) vs `server.ts`, `getLevelInfo`, `eslint firestore.rules`, `npm run lint`, `npm run build` | `0` missing/duplicate catalog items; Lv.15 cap + `bankedOverflowXp` verified on SD/SMP; `eslint firestore.rules`, `tsc --noEmit`, & Vite build exit `0` | **PASS** |
