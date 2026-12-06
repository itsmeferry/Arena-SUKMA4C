import 'dotenv/config';
import { execSync } from 'node:child_process';

const REPO_URL = 'https://github.com/itsmeferry/Arena-SUKMA4C.git';
const token = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '').trim();

if (!token) {
  console.error(
    [
      'ERROR: GITHUB_TOKEN belum ditemukan di environment / Secrets.',
      'Cara mengisi di Google AI Studio:',
      '1. Buka ikon Secrets (kunci/gembok) di sidebar kiri atau menu Settings Google AI Studio.',
      '2. Klik "Add Secret", isi Name: GITHUB_TOKEN dan Value: <Personal Access Token GitHub Anda>.',
      '3. Simpan Secret, lalu jalankan ulang "npm run push:github" atau minta asisten untuk push sekarang.',
    ].join('\n'),
  );
  process.exit(1);
}

function run(cmd, extraEnv = {}) {
  execSync(cmd, {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
}

try {
  execSync(`git config --global --add safe.directory "${process.cwd()}"`, { stdio: 'ignore' });
} catch {
  // Ignore if global git config is unavailable
}

try {
  run('git rev-parse --is-inside-work-tree');
} catch {
  run('git init -b main');
}

try {
  execSync('git config user.name', { stdio: 'ignore' });
} catch {
  run('git config user.name "ARENA SUKMA"');
}

try {
  execSync('git config user.email', { stdio: 'ignore' });
} catch {
  run('git config user.email "fsurya.windy@gmail.com"');
}

try {
  execSync('git remote get-url origin', { stdio: 'ignore' });
  run(`git remote set-url origin ${REPO_URL}`);
} catch {
  run(`git remote add origin ${REPO_URL}`);
}

run('git branch -M main');
run('git add -A');

const commitMsg =
  process.argv.slice(2).join(' ').trim() ||
  'feat: ARENA SUKMA · THE LEARNING ADVENTURE (3D World, Academy, Exam Arena, Content Studio & Sunday Event)';

try {
  execSync('git diff --cached --quiet', { stdio: 'ignore' });
  console.log('Tidak ada perubahan baru untuk di-commit. Melanjutkan push...');
} catch {
  run(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`);
}

const basicAuth = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
execSync(
  `git -c http.https://github.com/.extraheader="AUTHORIZATION: basic ${basicAuth}" push -u origin main`,
  { stdio: 'inherit' },
);
console.log(`Berhasil push ke ${REPO_URL} (branch main).`);
