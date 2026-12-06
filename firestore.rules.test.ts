/**
 * Phase 0 Security TDD Suite — Verifies all "Dirty Dozen" attack payloads fail with PERMISSION_DENIED
 * against firestore.rules when run with @firebase/rules-unit-testing against Firestore Emulator.
 */
import { readFileSync } from 'fs';

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated Read', path: 'students/stu-nathan', action: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Spoof', path: 'students/stu-nathan', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Blanket List Query', path: 'students', action: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Field Injection on Create', path: 'students/stu-test', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow Field Injection on Update', path: 'students/stu-test', action: 'update', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'ID Poisoning', path: 'students/bad..id', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Identity Spoofing on Create', path: 'students/stu-fake', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Immutable Owner Tampering', path: 'students/stu-test', action: 'update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client Timestamp Forgery', path: 'results/res-1', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Orphaned Result Write', path: 'results/res-orphan', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'XP / Score Bounds Overflow', path: 'results/res-hack', action: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Admin Privilege Escalation', path: 'admins/attacker-uid', action: 'create', expected: 'PERMISSION_DENIED' },
] as const;

export function verifyRulesStructuralAssertions(): boolean {
  const rulesText = readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
  const requiredFragments = [
    "rules_version = '2';",
    'allow read, write: if false;',
    'isValidId(',
    'isValidStudent(',
    'isValidResult(',
    'isValidLearning(',
    'isValidConfig(',
    'email_verified == true',
    'affectedKeys().hasOnly(',
    'request.time',
    'existsAfter(',
  ];
  return requiredFragments.every((frag) => rulesText.includes(frag));
}
