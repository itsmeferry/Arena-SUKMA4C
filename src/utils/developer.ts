export const DEVELOPER_STUDENT_ID = 'stu-ferry';
export const DEVELOPER_USERNAME_KEY = 'ferry';
export const DEVELOPER_DISPLAY_NAME = 'Ferry';

export interface DeveloperIdentityLike {
  id?: string | null;
  studentId?: string | null;
  name?: string | null;
  studentName?: string | null;
  isDeveloper?: boolean | null;
}

export function normalizeUsernameKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function isDeveloperUsername(raw?: string | null): boolean {
  return normalizeUsernameKey(raw) === DEVELOPER_USERNAME_KEY;
}

export function isDeveloperStudent(input?: DeveloperIdentityLike | string | null): boolean {
  if (!input) return false;
  if (typeof input === 'string') {
    const norm = input.trim().toLowerCase();
    return norm === DEVELOPER_STUDENT_ID || norm === DEVELOPER_USERNAME_KEY;
  }
  if (input.isDeveloper === true) return true;
  if (input.id && input.id.trim().toLowerCase() === DEVELOPER_STUDENT_ID) return true;
  if (input.studentId && input.studentId.trim().toLowerCase() === DEVELOPER_STUDENT_ID) return true;
  if (input.name && isDeveloperUsername(input.name)) return true;
  if (input.studentName && isDeveloperUsername(input.studentName)) return true;
  return false;
}
