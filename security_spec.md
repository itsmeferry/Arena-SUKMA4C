# Security Specification — Petualangan Kisi-Kisi Kelas 4 SD

## 1. Data Invariants
1. **Default-Deny Catch-All**: All Firestore paths not explicitly matched (`/{document=**}`) deny all reads and writes.
2. **Verified Identity Gate**: Every read/write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Admin & Owner Isolation**:
   - Only verified administrator (`fsurya.windy@gmail.com` with `email_verified == true` or document in `/admins/{uid}`) may access the full class roster/results.
   - Standard verified Google users may only `get`, `list`, `create`, `update`, or `delete` documents where `ownerUid == request.auth.uid`. Blanket `allow list: if isSignedIn();` is forbidden.
4. **No PII or Secret Lock Tokens in Cloud Docs**: `lockToken`, emails, phone numbers, and addresses are never stored in `/students/{studentId}` or `/results/{resultId}`.
5. **Relational Integrity on Results & Learning**: Creating `/results/{resultId}` or `/learning/{studentId}` requires `exists(/databases/$(database)/documents/students/$(...))` (or `existsAfter(...)` in same batch).
6. **Immutable Ownership & Temporal Integrity**:
   - `ownerUid`, `id`, `studentId`, `createdAt`, and `serverCreatedAt` cannot be modified after creation.
   - `serverCreatedAt == request.time` on create; `serverUpdatedAt == request.time` on create and update.
7. **Strict Schema & Bounds**:
   - Every ID matches `^[a-zA-Z0-9_\-]+$` and `.size() <= 128`.
   - Every string has explicit `.size()` bounds; every array has explicit `.size()` and first-element type validation; `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update prevent shadow fields.
   - `StudentCloudProfile` validates optional `gradeId` (`^(sd|smp|sma)-\d{1,2}$`) and `gradeLocked` (`bool`).

## 2. The "Dirty Dozen" Attack Payloads (All MUST fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /students/stu-nathan` with `auth = null`.
2. **Unverified Email Spoof**: `CREATE /students/stu-nathan` with `auth.token.email = "fsurya.windy@gmail.com"`, `email_verified = false`.
3. **Blanket List Query**: `LIST /students` as non-admin verified user without `where("ownerUid", "==", uid)`.
4. **Shadow Field Injection on Create**: `CREATE /students/stu-test` including `"isAdmin": true` or `"lockToken": "abc"`.
5. **Shadow Field Injection on Update**: `UPDATE /students/stu-test` adding `"secretRole": "super"`.
6. **ID Poisoning**: `CREATE /students/stu-../../../bad` or 200-char ID violating `isValidId()`.
7. **Identity Spoofing on Create**: Non-admin creating `/students/stu-fake` with `ownerUid: "someone-else"`.
8. **Immutable Owner Tampering**: Updating `/students/stu-test` to change `ownerUid` or `createdAt` or `serverCreatedAt`.
9. **Client Timestamp Forgery**: Creating `/results/res-1` or `/learning/stu-test` with a hardcoded past `serverCreatedAt` instead of `request.time`.
10. **Orphaned Result / Learning Write**: Creating `/results/res-orphan` or `/learning/stu-orphan` whose `studentId` does not exist in `/students/*`.
11. **XP / Score Bounds Overflow**: Creating `/results/res-hack` with `score: 9999` or `xpEarned: -500` or `xpEarned: 999999`.
12. **Admin Privilege Escalation**: Non-admin attempting `CREATE /admins/{uid}` with `{ role: "admin" }`.
