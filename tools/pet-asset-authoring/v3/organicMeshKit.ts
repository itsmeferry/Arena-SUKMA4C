import * as THREE from 'three';

export interface BoneWeightSample {
  boneIndex: number;
  weight: number;
}

export type VertexWeightResolver = (pos: THREE.Vector3, u: number, v: number) => BoneWeightSample[];

export interface LoftRing {
  center: THREE.Vector3;
  rx: number;
  ry: number;
  /** Optional local tangent/forward tilt around X (pitch) or Z (roll) */
  forward?: THREE.Vector3;
  up?: THREE.Vector3;
  /** Optional cross-section shape modulation (angle theta in [0, 2pi) -> scale multiplier [scaleX, scaleY] or radial offset) */
  profile?: (theta: number) => number;
  /** Bone weights at this ring */
  weights: BoneWeightSample[];
}

export interface LoftOptions {
  radialSegments?: number;
  capStart?: boolean;
  capEnd?: boolean;
  uvRepeatU?: number;
  uvRepeatV?: number;
  smoothNormals?: boolean;
}

function normalizeFourWeights(samples: BoneWeightSample[]): {
  indices: [number, number, number, number];
  weights: [number, number, number, number];
} {
  const merged = new Map<number, number>();
  for (const s of samples) {
    if (!Number.isFinite(s.weight) || s.weight <= 0) continue;
    merged.set(s.boneIndex, (merged.get(s.boneIndex) ?? 0) + s.weight);
  }
  const sorted = [...merged.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const sum = sorted.reduce((acc, [, w]) => acc + w, 0);
  const indices: [number, number, number, number] = [0, 0, 0, 0];
  const weights: [number, number, number, number] = [0, 0, 0, 0];
  if (sum <= 1e-6) {
    weights[0] = 1;
    return { indices, weights };
  }
  for (let i = 0; i < sorted.length; i++) {
    indices[i] = sorted[i][0];
    weights[i] = sorted[i][1] / sum;
  }
  return { indices, weights };
}

export function attachSkinAttributes(
  geometry: THREE.BufferGeometry,
  resolver: VertexWeightResolver,
): THREE.BufferGeometry {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const uvAttr = geometry.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const p = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(posAttr, i);
    const u = uvAttr ? uvAttr.getX(i) : 0;
    const v = uvAttr ? uvAttr.getY(i) : 0;
    const { indices, weights } = normalizeFourWeights(resolver(p, u, v));
    skinIndices.set(indices, i * 4);
    skinWeights.set(weights, i * 4);
  }

  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geometry;
}

/**
 * Builds a seamless organic lofted mesh along an ordered array of cross-section rings,
 * interpolating bone weights smoothly along ring boundaries so joints never tear.
 */
export function buildLoftedMesh(rings: LoftRing[], options: LoftOptions = {}): THREE.BufferGeometry {
  const seg = Math.max(8, options.radialSegments ?? 24);
  const capStart = options.capStart ?? true;
  const capEnd = options.capEnd ?? true;
  const uvU = options.uvRepeatU ?? 1;
  const uvV = options.uvRepeatV ?? 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const ringCount = rings.length;
  const arcLengths: number[] = [0];
  for (let r = 1; r < ringCount; r++) {
    arcLengths.push(arcLengths[r - 1] + rings[r].center.distanceTo(rings[r - 1].center));
  }
  const totalLen = Math.max(1e-5, arcLengths[ringCount - 1]);

  let prevTangent = new THREE.Vector3(0, 1, 0);
  let prevRight = new THREE.Vector3(1, 0, 0);

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    let tangent: THREE.Vector3;
    if (ring.forward) {
      tangent = ring.forward.clone().normalize();
    } else if (r === 0) {
      tangent = rings[1].center.clone().sub(ring.center).normalize();
    } else if (r === ringCount - 1) {
      tangent = ring.center.clone().sub(rings[r - 1].center).normalize();
    } else {
      tangent = rings[r + 1].center.clone().sub(rings[r - 1].center).normalize();
    }
    if (tangent.lengthSq() < 1e-6) tangent = prevTangent.clone();

    let right: THREE.Vector3;
    let localUp: THREE.Vector3;
    if (ring.up) {
      localUp = ring.up.clone().normalize();
      right = new THREE.Vector3().crossVectors(localUp, tangent).normalize();
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      localUp = new THREE.Vector3().crossVectors(tangent, right).normalize();
    } else {
      const rot = new THREE.Quaternion().setFromUnitVectors(prevTangent, tangent);
      right = prevRight.clone().applyQuaternion(rot).normalize();
      localUp = new THREE.Vector3().crossVectors(tangent, right).normalize();
    }
    prevTangent = tangent;
    prevRight = right;

    const vCoord = (arcLengths[r] / totalLen) * uvV;
    const { indices: bIdx, weights: bWgt } = normalizeFourWeights(ring.weights);

    for (let s = 0; s <= seg; s++) {
      const uFrac = s / seg;
      const theta = uFrac * Math.PI * 2;
      const mod = ring.profile ? ring.profile(theta) : 1;
      const lx = Math.cos(theta) * ring.rx * mod;
      const ly = Math.sin(theta) * ring.ry * mod;
      const vx = ring.center.x + right.x * lx + localUp.x * ly;
      const vy = ring.center.y + right.y * lx + localUp.y * ly;
      const vz = ring.center.z + right.z * lx + localUp.z * ly;
      positions.push(vx, vy, vz);
      uvs.push(uFrac * uvU, vCoord);
      skinIndices.push(...bIdx);
      skinWeights.push(...bWgt);
    }
  }

  const stride = seg + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < seg; s++) {
      const a = r * stride + s;
      const b = (r + 1) * stride + s;
      const c = (r + 1) * stride + (s + 1);
      const d = r * stride + (s + 1);
      indices.push(a, d, b);
      indices.push(d, c, b);
    }
  }

  if (capStart) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    const { indices: bIdx, weights: bWgt } = normalizeFourWeights(first.weights);
    positions.push(first.center.x, first.center.y, first.center.z);
    uvs.push(0.5 * uvU, 0);
    skinIndices.push(...bIdx);
    skinWeights.push(...bWgt);
    for (let s = 0; s < seg; s++) {
      indices.push(centerIdx, s + 1, s);
    }
  }

  if (capEnd) {
    const last = rings[ringCount - 1];
    const centerIdx = positions.length / 3;
    const base = (ringCount - 1) * stride;
    const { indices: bIdx, weights: bWgt } = normalizeFourWeights(last.weights);
    positions.push(last.center.x, last.center.y, last.center.z);
    uvs.push(0.5 * uvU, uvV);
    skinIndices.push(...bIdx);
    skinWeights.push(...bWgt);
    for (let s = 0; s < seg; s++) {
      indices.push(centerIdx, base + s, base + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  if (options.smoothNormals !== false) {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a deformed sculpted sphere/ellipsoid with custom vertex sculpt function
 * and smooth bone weight resolver.
 */
export function buildSculptedEllipsoid(
  rx: number,
  ry: number,
  rz: number,
  widthSeg: number,
  heightSeg: number,
  sculptFn: (p: THREE.Vector3, nx: number, ny: number, nz: number) => void,
  weightResolver: VertexWeightResolver,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSeg, heightSeg);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);
    p.set(nx * rx, ny * ry, nz * rz);
    sculptFn(p, nx, ny, nz);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return attachSkinAttributes(geo, weightResolver);
}

export interface WingBuildConfig {
  side: -1 | 1;
  shoulderPos: THREE.Vector3;
  elbowPos: THREE.Vector3;
  wristPos: THREE.Vector3;
  fingerTips: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  trailingInnerPos: THREE.Vector3;
  thickness?: number;
  boneRootIndex: number;
  boneMidIndex: number;
  boneTipIndex: number;
}

/**
 * Builds a true 3D volumetric double-sided dragon wing membrane with scalloped trailing lobes
 * and smooth 3-bone skin weights across wing_root, wing_mid, and wing_tip.
 */
export function buildVolumetricWingMembrane(cfg: WingBuildConfig): THREE.BufferGeometry {
  const {
    side,
    shoulderPos,
    elbowPos,
    wristPos,
    fingerTips,
    trailingInnerPos,
    boneRootIndex,
    boneMidIndex,
    boneTipIndex,
  } = cfg;
  const halfT = (cfg.thickness ?? 0.022) * 0.5;
  const cols = 16;
  const rows = 10;

  // Define leading curve (shoulder -> elbow -> wrist -> outer finger tip0)
  const leadingCurve = new THREE.CatmullRomCurve3([
    shoulderPos.clone(),
    elbowPos.clone(),
    wristPos.clone(),
    fingerTips[0].clone(),
  ]);

  // Define scalloped trailing edge from body trailingInnerPos -> tip2 -> scallop -> tip1 -> scallop -> tip0
  const scallopMid21 = fingerTips[2]
    .clone()
    .lerp(fingerTips[1], 0.5)
    .lerp(wristPos, 0.22);
  const scallopMid10 = fingerTips[1]
    .clone()
    .lerp(fingerTips[0], 0.5)
    .lerp(wristPos, 0.24);
  const innerScallop = trailingInnerPos
    .clone()
    .lerp(fingerTips[2], 0.5)
    .lerp(elbowPos, 0.24);

  const trailingCurve = new THREE.CatmullRomCurve3([
    trailingInnerPos.clone(),
    innerScallop,
    fingerTips[2].clone(),
    scallopMid21,
    fingerTips[1].clone(),
    scallopMid10,
    fingerTips[0].clone(),
  ]);

  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const gridCount = (rows + 1) * (cols + 1);

  const addSurface = (sign: 1 | -1) => {
    for (let r = 0; r <= rows; r++) {
      const v = r / rows; // 0 = leading edge, 1 = trailing edge
      for (let c = 0; c <= cols; c++) {
        const u = c / cols; // 0 = root, 1 = outer tip
        const lead = leadingCurve.getPoint(u);
        const trail = trailingCurve.getPoint(u);
        const pt = lead.clone().lerp(trail, v);

        // Gentle aerodynamic camber dome along chord
        const camber = Math.sin(v * Math.PI) * 0.045 * (1 - u * 0.45);
        pt.z += camber;

        // Taper thickness near trailing edge and wing tips
        const edgePinch = Math.sin(Math.min(1, v * 0.92 + 0.08) * Math.PI) * (1 - u * 0.35);
        const thickOffset = sign * halfT * Math.max(0.18, edgePinch);
        // Offset mostly along membrane normal (~ +Z / +Y)
        const chordVec = trail.clone().sub(lead).normalize();
        const spanVec = new THREE.Vector3(side, 0.1, -0.15).normalize();
        const normal = new THREE.Vector3().crossVectors(spanVec, chordVec).normalize();
        if (normal.z < 0) normal.negate();
        pt.addScaledVector(normal, thickOffset);

        positions.push(pt.x, pt.y, pt.z);
        uvs.push(u, v);

        // Smooth 3-bone span blend: root -> mid -> tip
        let wRoot = 0;
        let wMid = 0;
        let wTip = 0;
        if (u < 0.42) {
          const t = u / 0.42;
          wRoot = 1 - t * 0.72;
          wMid = t * 0.72;
        } else {
          const t = (u - 0.42) / 0.58;
          wRoot = Math.max(0, 0.28 * (1 - t));
          wMid = 0.72 * (1 - t) + 0.18 * t;
          wTip = 1 - wRoot - wMid;
        }
        const { indices: bIdx, weights: bWgt } = normalizeFourWeights([
          { boneIndex: boneRootIndex, weight: wRoot },
          { boneIndex: boneMidIndex, weight: wMid },
          { boneIndex: boneTipIndex, weight: wTip },
        ]);
        skinIndices.push(...bIdx);
        skinWeights.push(...bWgt);
      }
    }
  };

  // Front face (0..gridCount-1) and Back face (gridCount..2*gridCount-1)
  addSurface(1);
  addSurface(-1);

  const stride = cols + 1;
  // Front surface triangles
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = (r + 1) * stride + c;
      const cIdx = (r + 1) * stride + (c + 1);
      const d = r * stride + (c + 1);
      if (side > 0) {
        indices.push(a, b, d, d, b, cIdx);
      } else {
        indices.push(a, d, b, d, cIdx, b);
      }
    }
  }
  // Back surface triangles (reversed winding)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = gridCount + r * stride + c;
      const b = gridCount + (r + 1) * stride + c;
      const cIdx = gridCount + (r + 1) * stride + (c + 1);
      const d = gridCount + r * stride + (c + 1);
      if (side > 0) {
        indices.push(a, d, b, d, cIdx, b);
      } else {
        indices.push(a, b, d, d, b, cIdx);
      }
    }
  }

  // Stitch perimeter edges so membrane is closed manifold
  const stitchEdge = (frontA: number, frontB: number) => {
    const backA = gridCount + frontA;
    const backB = gridCount + frontB;
    if (side > 0) {
      indices.push(frontA, backA, frontB, frontB, backA, backB);
    } else {
      indices.push(frontA, frontB, backA, frontB, backB, backA);
    }
  };
  // Leading edge (r = 0)
  for (let c = 0; c < cols; c++) stitchEdge(c + 1, c);
  // Trailing edge (r = rows)
  for (let c = 0; c < cols; c++) stitchEdge(rows * stride + c, rows * stride + c + 1);
  // Root edge (c = 0)
  for (let r = 0; r < rows; r++) stitchEdge(r * stride, (r + 1) * stride);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges multiple skinned BufferGeometries (matching attributes: position, normal, uv, skinIndex, skinWeight)
 * into a single optimized draw-call geometry. Preserves morph attributes if present on any part.
 */
export function mergeSkinnedGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (parts.length === 1) return parts[0];

  const nonIndexedParts = parts.map((p) => {
    const outPart = p.index ? p.toNonIndexed() : p.clone();
    if (p.index && p.morphAttributes?.position?.length) {
      const idxArr = p.index.array;
      outPart.morphAttributes.position = p.morphAttributes.position.map((mAttr) => {
        const expanded = new Float32Array(idxArr.length * 3);
        for (let k = 0; k < idxArr.length; k++) {
          const srcIdx = idxArr[k];
          expanded[k * 3] = mAttr.getX(srcIdx);
          expanded[k * 3 + 1] = mAttr.getY(srcIdx);
          expanded[k * 3 + 2] = mAttr.getZ(srcIdx);
        }
        const resAttr = new THREE.BufferAttribute(expanded, 3);
        resAttr.name = mAttr.name;
        return resAttr;
      });
    }
    return outPart;
  });
  let totalVerts = 0;
  for (const p of nonIndexedParts) {
    if (!p.getAttribute('normal')) p.computeVertexNormals();
    totalVerts += p.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const skinIndices = new Uint16Array(totalVerts * 4);
  const skinWeights = new Float32Array(totalVerts * 4);

  const morphNames = new Set<string>();
  for (const p of nonIndexedParts) {
    for (const key of Object.keys(p.morphAttributes)) {
      if (key === 'position') {
        const list = p.morphAttributes.position ?? [];
        list.forEach((attr) => {
          if (attr.name) morphNames.add(attr.name);
        });
      }
    }
  }

  const mergedMorphs = new Map<string, Float32Array>();
  for (const name of morphNames) {
    mergedMorphs.set(name, new Float32Array(totalVerts * 3));
  }

  let offset = 0;
  for (const p of nonIndexedParts) {
    const pos = p.getAttribute('position') as THREE.BufferAttribute;
    const norm = p.getAttribute('normal') as THREE.BufferAttribute;
    const uv = p.getAttribute('uv') as THREE.BufferAttribute | undefined;
    const sIdx = p.getAttribute('skinIndex') as THREE.BufferAttribute;
    const sWgt = p.getAttribute('skinWeight') as THREE.BufferAttribute;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const dst = offset + i;
      positions[dst * 3] = pos.getX(i);
      positions[dst * 3 + 1] = pos.getY(i);
      positions[dst * 3 + 2] = pos.getZ(i);

      normals[dst * 3] = norm.getX(i);
      normals[dst * 3 + 1] = norm.getY(i);
      normals[dst * 3 + 2] = norm.getZ(i);

      uvs[dst * 2] = uv ? uv.getX(i) : 0;
      uvs[dst * 2 + 1] = uv ? uv.getY(i) : 0;

      skinIndices[dst * 4] = sIdx.getX(i);
      skinIndices[dst * 4 + 1] = sIdx.getY(i);
      skinIndices[dst * 4 + 2] = sIdx.getZ(i);
      skinIndices[dst * 4 + 3] = sIdx.getW(i);

      skinWeights[dst * 4] = sWgt.getX(i);
      skinWeights[dst * 4 + 1] = sWgt.getY(i);
      skinWeights[dst * 4 + 2] = sWgt.getZ(i);
      skinWeights[dst * 4 + 3] = sWgt.getW(i);
    }

    const posMorphs = p.morphAttributes.position ?? [];
    for (const [name, targetArr] of mergedMorphs) {
      const matching = posMorphs.find((m) => m.name === name);
      for (let i = 0; i < count; i++) {
        const dst = offset + i;
        if (matching) {
          targetArr[dst * 3] = matching.getX(i);
          targetArr[dst * 3 + 1] = matching.getY(i);
          targetArr[dst * 3 + 2] = matching.getZ(i);
        } else {
          targetArr[dst * 3] = pos.getX(i);
          targetArr[dst * 3 + 1] = pos.getY(i);
          targetArr[dst * 3 + 2] = pos.getZ(i);
        }
      }
    }

    offset += count;
    p.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));

  if (mergedMorphs.size > 0) {
    out.morphAttributes.position = [...mergedMorphs.entries()].map(([name, arr]) => {
      const attr = new THREE.BufferAttribute(arr, 3);
      attr.name = name;
      return attr;
    });
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
