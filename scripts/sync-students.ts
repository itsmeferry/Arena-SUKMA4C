import path from 'path';
import { fileURLToPath } from 'url';
import { syncStudentsAndResultsByUsername } from '../server/usernameSync';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const csvFlagIdx = args.findIndex((a) => a === '--csv');
const explicitCsvPath = csvFlagIdx >= 0 ? args[csvFlagIdx + 1] : undefined;

const summary = syncStudentsAndResultsByUsername(rootDir, {
  csvPath: explicitCsvPath,
  dryRun,
});

console.log(
  JSON.stringify(
    {
      mode: dryRun ? 'dry-run' : 'applied',
      ...summary,
    },
    null,
    2,
  ),
);
