#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { build } from 'esbuild';
import { validateGlbStructure, validatePngRender } from './validate_glb_v3.mjs';

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    return await import('/usr/local/share/bun-global/node_modules/playwright/index.mjs');
  }
}

const entryTs = process.argv[2];
const outDir = process.argv[3];
if (!entryTs || !outDir) {
  console.error('Usage: node run_pipeline.mjs <author-entry.ts> <output-dir>');
  process.exit(1);
}

const absEntry = path.resolve(entryTs);
const absOut = path.resolve(outDir);
await fs.mkdir(absOut, { recursive: true });

// Bundle the TypeScript authoring script + Three.js into a single browser IIFE
const bundled = await build({
  entryPoints: [absEntry],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
});
const jsCode = bundled.outputFiles[0].text;

const html = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;background:#0f172a">
<script>${jsCode}</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
  const payload = await page.evaluate(async () => {
    if (typeof window.__runPetAuthoring !== 'function') {
      throw new Error('window.__runPetAuthoring is not defined');
    }
    return await window.__runPetAuthoring();
  });

  if (errors.length > 0) {
    throw new Error(`Browser execution errors: ${errors.join(' | ')}`);
  }

  for (const asset of payload.assets) {
    const glbPath = path.join(absOut, asset.glbFilename);
    const glbBuf = Buffer.from(asset.glbBase64, 'base64');
    await fs.writeFile(glbPath, glbBuf);

    for (const r of asset.renders) {
      const b64 = r.dataUrl.replace(/^data:image\/png;base64,/, '');
      await fs.writeFile(path.join(absOut, r.filename), Buffer.from(b64, 'base64'));
    }
    if (asset.posesSheetDataUrl && asset.posesSheetFilename) {
      const b64 = asset.posesSheetDataUrl.replace(/^data:image\/png;base64,/, '');
      await fs.writeFile(path.join(absOut, asset.posesSheetFilename), Buffer.from(b64, 'base64'));
    }
  }

  if (payload.manifest) {
    await fs.writeFile(path.join(absOut, 'manifest.json'), JSON.stringify(payload.manifest, null, 2) + '\n');
  }

  // Run structural + render validation on every output
  const validationReport = {
    validatedAt: new Date().toISOString(),
    renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping (Playwright Chromium WebGL2)',
    glbs: [],
    pngs: [],
  };

  for (const asset of payload.assets) {
    const glbReport = validateGlbStructure(path.join(absOut, asset.glbFilename), asset.validationOptions || {});
    validationReport.glbs.push(glbReport);
    for (const r of asset.renders) {
      validationReport.pngs.push(
        validatePngRender(path.join(absOut, r.filename), {
          allowEdgeTouch: r.filename.includes('podium') || r.filename.includes('sheet'),
        }),
      );
    }
    if (asset.posesSheetFilename) {
      validationReport.pngs.push(
        validatePngRender(path.join(absOut, asset.posesSheetFilename), { allowEdgeTouch: true }),
      );
    }
  }

  await fs.writeFile(path.join(absOut, 'validation-report.json'), JSON.stringify(validationReport, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'PIPELINE_PASSED', outDir: absOut, validationReport }, null, 2));
} finally {
  await browser.close();
  server.close();
}
