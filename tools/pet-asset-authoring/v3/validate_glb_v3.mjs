#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const COMPONENT_SIZE = {
  5120: 1, // BYTE
  5121: 1, // UNSIGNED_BYTE
  5122: 2, // SHORT
  5123: 2, // UNSIGNED_SHORT
  5125: 4, // UNSIGNED_INT
  5126: 4, // FLOAT
};

const TYPE_COMPONENTS = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

function fail(msg) {
  throw new Error(`GLB_VALIDATION_FAILED: ${msg}`);
}

export function parseGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 28) fail(`GLB file too small: ${filePath}`);
  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  if (magic !== 'glTF' || version !== 2 || totalLen !== buf.length) {
    fail(`Invalid GLB header/length in ${filePath}: magic=${magic}, version=${version}, total=${totalLen}, actual=${buf.length}`);
  }

  let offset = 12;
  let jsonDoc = null;
  let binChunk = null;
  while (offset < buf.length) {
    if (offset + 8 > buf.length) fail(`Truncated chunk header in ${filePath}`);
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    offset += 8;
    if (offset + chunkLen > buf.length) fail(`Truncated chunk body in ${filePath}`);
    const chunkData = buf.subarray(offset, offset + chunkLen);
    if (chunkType === 0x4e4f534a) {
      jsonDoc = JSON.parse(chunkData.toString('utf8').replace(/[\s\0]+$/, ''));
    } else if (chunkType === 0x004e4942) {
      binChunk = chunkData;
    }
    offset += chunkLen;
  }

  if (!jsonDoc) fail(`Missing JSON chunk in ${filePath}`);
  if (!binChunk) fail(`Missing BIN chunk in ${filePath}`);
  return { buf, jsonDoc, binChunk, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
}

function readAccessorValues(jsonDoc, binChunk, accessorIdx) {
  const acc = jsonDoc.accessors?.[accessorIdx];
  if (!acc) fail(`Invalid accessor index ${accessorIdx}`);
  const bv = jsonDoc.bufferViews?.[acc.bufferView];
  if (!bv) fail(`Missing bufferView for accessor ${accessorIdx}`);
  const numComp = TYPE_COMPONENTS[acc.type];
  const compBytes = COMPONENT_SIZE[acc.componentType];
  if (!numComp || !compBytes) fail(`Unsupported accessor format: ${acc.type}/${acc.componentType}`);

  const stride = bv.byteStride || numComp * compBytes;
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const out = new Float64Array(acc.count * numComp);

  for (let i = 0; i < acc.count; i++) {
    const rowBase = start + i * stride;
    for (let c = 0; c < numComp; c++) {
      const p = rowBase + c * compBytes;
      if (p + compBytes > binChunk.length) fail(`Accessor ${accessorIdx} out of BIN bounds`);
      let v = 0;
      if (acc.componentType === 5126) v = binChunk.readFloatLE(p);
      else if (acc.componentType === 5123) v = binChunk.readUInt16LE(p);
      else if (acc.componentType === 5121) v = binChunk.readUInt8(p);
      else if (acc.componentType === 5125) v = binChunk.readUInt32LE(p);
      else if (acc.componentType === 5122) v = binChunk.readInt16LE(p);
      else if (acc.componentType === 5120) v = binChunk.readInt8(p);
      if (!Number.isFinite(v)) {
        fail(`NaN/Infinity detected in accessor ${accessorIdx} at item ${i}`);
      }
      out[i * numComp + c] = v;
    }
  }
  return { acc, values: out, numComp };
}

export function validateGlbStructure(filePath, opts = {}) {
  const { jsonDoc, binChunk, sha256, buf } = parseGlb(filePath);
  const requiredBones = opts.requiredBones ?? [
    'Root', 'Pelvis', 'Spine_01', 'Spine_02', 'Neck', 'Head', 'Jaw',
    'Tail_01', 'Tail_02', 'Tail_03', 'Tail_Tip',
    'Wing_Root_L', 'Wing_Mid_L', 'Wing_Tip_L',
    'Wing_Root_R', 'Wing_Mid_R', 'Wing_Tip_R',
    'Front_Leg_L', 'Front_Leg_R', 'Hind_Leg_L', 'Hind_Leg_R',
  ];
  const requiredClips = opts.requiredClips ?? ['Idle_Grounded', 'Wing_Flap_Grounded', 'Tail_Sway'];
  const minMultiBoneRatio = opts.minMultiBoneRatio ?? 0.08;

  const nodes = jsonDoc.nodes ?? [];
  const meshes = jsonDoc.meshes ?? [];
  const skins = jsonDoc.skins ?? [];
  const materials = jsonDoc.materials ?? [];
  const animations = jsonDoc.animations ?? [];

  if (meshes.length < 1) fail(`${filePath}: no meshes found`);
  if (skins.length < 1) fail(`${filePath}: no skin found`);
  if (materials.length < 2) fail(`${filePath}: expected multiple PBR materials`);

  const nodeNames = new Set(nodes.map((n) => n.name).filter(Boolean));
  for (const boneName of requiredBones) {
    if (!nodeNames.has(boneName)) {
      fail(`${filePath}: missing required anatomy/skeleton node "${boneName}"`);
    }
  }

  // Validate all accessors for NaN/Infinity
  for (let i = 0; i < (jsonDoc.accessors?.length ?? 0); i++) {
    readAccessorValues(jsonDoc, binChunk, i);
  }

  // Validate node matrices/transforms
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    for (const arr of [n.translation, n.rotation, n.scale, n.matrix]) {
      if (arr && arr.some((x) => !Number.isFinite(x))) {
        fail(`${filePath}: non-finite transform on node ${i} (${n.name || ''})`);
      }
    }
  }

  const jointCount = skins[0].joints?.length ?? 0;
  if (jointCount < requiredBones.length) {
    fail(`${filePath}: skin[0] has only ${jointCount} joints, expected >= ${requiredBones.length}`);
  }
  if (skins[0].inverseBindMatrices !== undefined) {
    const ibm = readAccessorValues(jsonDoc, binChunk, skins[0].inverseBindMatrices);
    if (ibm.acc.count !== jointCount) {
      fail(`${filePath}: inverseBindMatrices count (${ibm.acc.count}) != joints (${jointCount})`);
    }
  }

  let totalVerts = 0;
  let totalTriangles = 0;
  let multiBoneVerts = 0;
  let morphDeltaMax = 0;
  let skinnedPrimitives = 0;
  const minPos = [Infinity, Infinity, Infinity];
  const maxPos = [-Infinity, -Infinity, -Infinity];

  for (const mesh of meshes) {
    for (const prim of mesh.primitives ?? []) {
      if (prim.material === undefined || !materials[prim.material]) {
        fail(`${filePath}: mesh primitive "${mesh.name}" has missing material`);
      }
      const mat = materials[prim.material];
      if (!mat.pbrMetallicRoughness) {
        fail(`${filePath}: material "${mat.name}" lacks pbrMetallicRoughness`);
      }
      const posIdx = prim.attributes?.POSITION;
      if (posIdx === undefined) fail(`${filePath}: primitive missing POSITION`);
      const pos = readAccessorValues(jsonDoc, binChunk, posIdx);
      totalVerts += pos.acc.count;
      for (let i = 0; i < pos.acc.count; i++) {
        const x = pos.values[i * 3];
        const y = pos.values[i * 3 + 1];
        const z = pos.values[i * 3 + 2];
        if (x < minPos[0]) minPos[0] = x;
        if (y < minPos[1]) minPos[1] = y;
        if (z < minPos[2]) minPos[2] = z;
        if (x > maxPos[0]) maxPos[0] = x;
        if (y > maxPos[1]) maxPos[1] = y;
        if (z > maxPos[2]) maxPos[2] = z;
      }

      if (prim.indices !== undefined) {
        const idxAcc = jsonDoc.accessors[prim.indices];
        totalTriangles += Math.floor(idxAcc.count / 3);
      } else {
        totalTriangles += Math.floor(pos.acc.count / 3);
      }

      if (prim.attributes?.JOINTS_0 !== undefined && prim.attributes?.WEIGHTS_0 !== undefined) {
        skinnedPrimitives++;
        const jData = readAccessorValues(jsonDoc, binChunk, prim.attributes.JOINTS_0);
        const wData = readAccessorValues(jsonDoc, binChunk, prim.attributes.WEIGHTS_0);
        if (jData.acc.count !== pos.acc.count || wData.acc.count !== pos.acc.count) {
          fail(`${filePath}: JOINTS_0/WEIGHTS_0 vertex count mismatch`);
        }
        for (let v = 0; v < pos.acc.count; v++) {
          let wSum = 0;
          let activeBones = 0;
          for (let k = 0; k < 4; k++) {
            const j = jData.values[v * 4 + k];
            const w = wData.values[v * 4 + k];
            if (j < 0 || j >= jointCount) {
              fail(`${filePath}: out-of-range joint index ${j} (joints=${jointCount})`);
            }
            if (w > 0.01) activeBones++;
            wSum += w;
          }
          if (Math.abs(wSum - 1.0) > 0.02) {
            fail(`${filePath}: unnormalized vertex weight sum=${wSum.toFixed(4)} at vertex ${v}`);
          }
          if (activeBones >= 2) multiBoneVerts++;
        }
      }

      for (const target of prim.targets ?? []) {
        if (target.POSITION !== undefined) {
          const delta = readAccessorValues(jsonDoc, binChunk, target.POSITION);
          for (let i = 0; i < delta.values.length; i++) {
            const abs = Math.abs(delta.values[i]);
            if (abs > morphDeltaMax) morphDeltaMax = abs;
          }
        }
      }
    }
  }

  if (skinnedPrimitives < 1) fail(`${filePath}: no skinned mesh primitives found`);
  const multiBoneRatio = totalVerts > 0 ? multiBoneVerts / totalVerts : 0;
  if (multiBoneRatio < minMultiBoneRatio) {
    fail(`${filePath}: rigid single-bone skinning detected (multiBoneRatio=${(multiBoneRatio * 100).toFixed(1)}%, min=${(minMultiBoneRatio * 100).toFixed(1)}%)`);
  }
  if ((opts.requireMorphs ?? true) && morphDeltaMax < 0.001) {
    fail(`${filePath}: morph targets missing or have zero displacement`);
  }

  // Verify meshes using skin actually reference a valid skin on their node
  const skinnedMeshNodes = nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined);
  if (skinnedMeshNodes.length < 1) {
    fail(`${filePath}: no scene node connects a mesh to a skin`);
  }

  // Validate animations
  const clipNames = new Set(animations.map((a) => a.name));
  for (const reqClip of requiredClips) {
    if (!clipNames.has(reqClip)) {
      fail(`${filePath}: missing required animation clip "${reqClip}"`);
    }
  }
  for (const anim of animations) {
    if (!anim.channels?.length || !anim.samplers?.length) {
      fail(`${filePath}: animation "${anim.name}" has empty channels or samplers`);
    }
    for (const ch of anim.channels) {
      if (ch.sampler === undefined || !anim.samplers[ch.sampler]) {
        fail(`${filePath}: animation "${anim.name}" invalid sampler ${ch.sampler}`);
      }
      const targetNode = ch.target?.node;
      if (targetNode === undefined || !nodes[targetNode]) {
        fail(`${filePath}: animation "${anim.name}" targets missing node ${targetNode}`);
      }
    }
  }

  // Validate embedded textures
  const textureCount = jsonDoc.textures?.length ?? 0;
  const imageCount = jsonDoc.images?.length ?? 0;
  if ((opts.requireTextures ?? true) && (textureCount < 2 || imageCount < 2)) {
    fail(`${filePath}: expected embedded PBR textures, got textures=${textureCount}, images=${imageCount}`);
  }

  const sizeX = maxPos[0] - minPos[0];
  const sizeY = maxPos[1] - minPos[1];
  const sizeZ = maxPos[2] - minPos[2];
  if (sizeY < 0.35 || sizeX < 0.25 || sizeZ < 0.25) {
    fail(`${filePath}: degenerate bounding box (${sizeX.toFixed(3)} x ${sizeY.toFixed(3)} x ${sizeZ.toFixed(3)})`);
  }

  return {
    file: path.basename(filePath),
    bytes: buf.length,
    sha256,
    meshes: meshes.length,
    materials: materials.length,
    textures: textureCount,
    joints: jointCount,
    vertices: totalVerts,
    triangles: totalTriangles,
    multiBoneRatio: Number(multiBoneRatio.toFixed(4)),
    morphDeltaMax: Number(morphDeltaMax.toFixed(4)),
    animations: animations.map((a) => a.name),
    bounds: {
      min: minPos.map((v) => Number(v.toFixed(4))),
      max: maxPos.map((v) => Number(v.toFixed(4))),
      size: [Number(sizeX.toFixed(4)), Number(sizeY.toFixed(4)), Number(sizeZ.toFixed(4))],
    },
  };
}

export function validatePngRender(pngPath, opts = {}) {
  const buf = fs.readFileSync(pngPath);
  if (buf.length < 33 || buf.subarray(0, 8).compare(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) !== 0) {
    fail(`Invalid PNG signature: ${pngPath}`);
  }

  let off = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + len;
  }

  const minRes = opts.minResolution ?? 720;
  if (width < minRes || height < minRes) {
    fail(`${pngPath}: resolution ${width}x${height} below minimum ${minRes}x${minRes}`);
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    fail(`${pngPath}: expected 8-bit RGB/RGBA PNG (bitDepth=${bitDepth}, colorType=${colorType})`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const pixels = new Uint8Array(height * stride);

  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const rowIn = y * (stride + 1);
    const filter = raw[rowIn];
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowIn + 1 + x];
      const left = x >= bpp ? pixels[rowOut + x - bpp] : 0;
      const up = y > 0 ? pixels[rowOut - stride + x] : 0;
      const upLeft = y > 0 && x >= bpp ? pixels[rowOut - stride + x - bpp] : 0;
      let recon = val;
      if (filter === 1) recon = (val + left) & 0xff;
      else if (filter === 2) recon = (val + up) & 0xff;
      else if (filter === 3) recon = (val + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paeth(left, up, upLeft)) & 0xff;
      pixels[rowOut + x] = recon;
    }
  }

  // Sample corner background color and compute foreground coverage & luminance
  const bgR = pixels[0];
  const bgG = pixels[1];
  const bgB = pixels[2];
  let sumLum = 0;
  let fgPixels = 0;
  let fgLumSum = 0;
  let fgMinY = height;
  let fgMaxY = -1;
  let fgMinX = width;
  let fgMaxX = -1;
  const step = 2;
  let sampled = 0;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * bpp;
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      sumLum += lum;
      sampled++;
      const diff = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
      if (diff > 18) {
        fgPixels++;
        fgLumSum += lum;
        if (y < fgMinY) fgMinY = y;
        if (y > fgMaxY) fgMaxY = y;
        if (x < fgMinX) fgMinX = x;
        if (x > fgMaxX) fgMaxX = x;
      }
    }
  }

  const fgCoverage = fgPixels / Math.max(1, sampled);
  const fgMeanLum = fgPixels > 0 ? fgLumSum / fgPixels : 0;

  if (fgCoverage < 0.05) {
    fail(`${pngPath}: character silhouette too small or empty (${(fgCoverage * 100).toFixed(1)}% coverage)`);
  }
  if (fgMeanLum < 0.12) {
    fail(`${pngPath}: foreground subject is severely underexposed/black (meanLum=${fgMeanLum.toFixed(3)})`);
  }
  // Ensure character is not clipped severely at top/bottom edge unless requested (contact sheet allows edge)
  if (!opts.allowEdgeTouch && (fgMinY <= 2 || fgMaxY >= height - 3 || fgMinX <= 2 || fgMaxX >= width - 3)) {
    fail(`${pngPath}: subject clipped at viewport border (bbox x=[${fgMinX},${fgMaxX}], y=[${fgMinY},${fgMaxY}])`);
  }

  return {
    file: path.basename(pngPath),
    width,
    height,
    bytes: buf.length,
    fgCoverage: Number(fgCoverage.toFixed(4)),
    fgMeanLum: Number(fgMeanLum.toFixed(4)),
    silhouetteBox: { minX: fgMinX, minY: fgMinY, maxX: fgMaxX, maxY: fgMaxY },
  };
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const targetDir = process.argv[2];
  if (!targetDir) {
    console.error('Usage: node validate_glb_v3.mjs <revision-dir> [--allow-edge]');
    process.exit(1);
  }
  const files = fs.readdirSync(targetDir);
  const glbs = files.filter((f) => f.endsWith('.glb'));
  const pngs = files.filter((f) => f.endsWith('.png'));
  if (!glbs.length) fail(`No .glb files in ${targetDir}`);
  const glbResults = glbs.map((f) => validateGlbStructure(path.join(targetDir, f)));
  const pngResults = pngs.map((f) =>
    validatePngRender(path.join(targetDir, f), {
      allowEdgeTouch: f.includes('sheet') || f.includes('podium'),
    }),
  );
  console.log(JSON.stringify({ status: 'PASSED', glbs: glbResults, pngs: pngResults }, null, 2));
}
