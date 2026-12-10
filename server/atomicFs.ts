import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const fileWriteQueues = new Map<string, Promise<void>>();

/**
 * Serializes asynchronous writes per file path to prevent race conditions
 * without blocking the Node.js event loop.
 */
export function writeJsonAtomicAsync(filePath: string, data: unknown, indent = 2): Promise<void> {
  const resolved = path.resolve(filePath);
  const prev = fileWriteQueues.get(resolved) ?? Promise.resolve();

  const next = prev
    .catch(() => undefined)
    .then(async () => {
      const dir = path.dirname(resolved);
      await fsp.mkdir(dir, { recursive: true });

      const suffix = `${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
      const tmpPath = `${resolved}.${suffix}`;
      const serialized = JSON.stringify(data, null, indent);

      try {
        await fsp.writeFile(tmpPath, serialized, 'utf8');
        await fsp.rename(tmpPath, resolved);
      } catch (err) {
        try {
          await fsp.unlink(tmpPath);
        } catch {
          // Ignore cleanup failure
        }
        throw err;
      }
    });

  fileWriteQueues.set(resolved, next);
  return next.finally(() => {
    if (fileWriteQueues.get(resolved) === next) {
      fileWriteQueues.delete(resolved);
    }
  });
}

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
