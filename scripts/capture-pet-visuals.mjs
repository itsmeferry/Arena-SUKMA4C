import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const baseUrl = process.env.PET_REVIEW_URL ?? 'http://127.0.0.1:4173/pet-render-review';
const sourceSha = process.env.GITHUB_SHA ?? 'local';
const runNumber = process.env.GITHUB_RUN_NUMBER ?? 'local';
const outputDir = process.env.PET_CAPTURE_DIR;
if (!outputDir) throw new Error('PET_CAPTURE_DIR is required');

const levels = [
  { level: 1, stage: 'starter' },
  { level: 3, stage: 'youngling' },
  { level: 5, stage: 'awakened' },
  { level: 8, stage: 'ascendant' },
  { level: 11, stage: 'mythic' },
  { level: 15, stage: 'ultimate' },
];

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

try {
  page.on('console', message => console.log('[browser:' + message.type() + '] ' + message.text()));
  page.on('requestfailed', request => console.log('[request-failed] ' + request.url() + ' :: ' + request.failure()?.errorText));
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('load', { timeout: 30000 }).catch(() => console.log('[capture] load event timed out; continuing with canvas readiness check'));
  const canvas = page.locator('canvas').first();
  await canvas.waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForFunction(() => {
    const canvasEl = document.querySelector('canvas');
    return canvasEl instanceof HTMLCanvasElement && canvasEl.width > 0 && canvasEl.height > 0;
  }, { timeout: 60000 });

  const captures = [];
  for (const item of levels) {
    if (item.level !== 1) {
      await page.getByRole('button', { name: new RegExp('Lv\\.\\s*' + item.level + '(?:\\s|$)') }).click();
      await page.waitForTimeout(1400);
    } else {
      await page.waitForTimeout(900);
    }

    const dimensions = await canvas.evaluate(el => ({ width: el.width, height: el.height }));
    if (dimensions.width < 200 || dimensions.height < 200) {
      throw new Error('Renderer canvas has invalid dimensions at level ' + item.level);
    }
    const filename = 'level-' + String(item.level).padStart(2, '0') + '-' + item.stage + '.png';
    await canvas.screenshot({ path: path.join(outputDir, filename), animations: 'disabled' });
    captures.push({ level: item.level, stage: item.stage, file: filename, canvas: dimensions });
  }

  if (pageErrors.length) throw new Error('Browser runtime errors: ' + pageErrors.join(' | '));

  const manifest = {
    petId: 'pet_dragon_fire',
    displayName: 'Naga Api Legendaris',
    captureType: 'production-component-threejs-canvas',
    approvalStatus: 'pending-owner-visual-review',
    sourceCommit: sourceSha,
    githubRunNumber: runNumber,
    capturedAt: new Date().toISOString(),
    route: '/pet-render-review',
    renderer: 'RobloxAvatar3D / Three.js',
    browser: 'Playwright Chromium with SwiftShader',
    levels: captures,
    notes: [
      'Images are captured directly from the application WebGL canvas.',
      'This automated capture is not an owner approval.',
      'Review on a physical Android device is still required.'
    ]
  };
  await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ outputDir, captures, sourceSha }, null, 2));
} finally {
  await browser.close();
}
