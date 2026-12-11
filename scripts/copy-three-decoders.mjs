import { cp, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('node_modules/three/examples/jsm/libs/basis');
const destination = path.resolve('public/three/basis');

try {
  await access(path.join(source, 'basis_transcoder.js'));
} catch {
  throw new Error('Three.js Basis Universal transcoder assets are missing. Run bun install before building.');
}

await mkdir(path.dirname(destination), { recursive: true });
await cp(source, destination, { recursive: true, force: true });
console.log('Copied Three.js Basis Universal transcoder to public/three/basis');
