import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Writes JSON data atomically via a temporary sibling file and rename,
 * preventing partial writes or file corruption under concurrent access.
 */
export function writeJsonAtomic(filePath: string, data: unknown, indent = 2): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const suffix = `${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  const tmpPath = `${filePath}.${suffix}`;
  const serialized = JSON.stringify(data, null, indent);

  try {
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignore cleanup failure
    }
    throw err;
  }
}
