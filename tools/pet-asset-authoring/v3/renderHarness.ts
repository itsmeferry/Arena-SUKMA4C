import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface RenderShotSpec {
  filename: string;
  azimuthDeg: number;
  elevationDeg: number;
  background: 'neutral' | 'podium';
  clipName?: string;
  clipTime?: number;
  distanceMul?: number;
}

export interface AuthorExportResult {
  glbBase64: string;
  renders: Array<{ filename: string; dataUrl: string }>;
  posesSheetDataUrl?: string;
  bounds: { min: [number, number, number]; max: [number, number, number]; size: [number, number, number] };
}

export async function exportSceneToGlbBuffer(
  root: THREE.Object3D,
  animations: THREE.AnimationClip[],
): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter returned JSON instead of binary GLB'));
        }
      },
      (error) => reject(error),
      {
        binary: true,
        animations,
        onlyVisible: true,
        embedImages: true,
      },
    );
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(10, 14, 24, 0.42)');
  grad.addColorStop(0.55, 'rgba(10, 14, 24, 0.14)');
  grad.addColorStop(0.92, 'rgba(10, 14, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStudioPedestal(radius: number): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.55,
    metalness: 0.25,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#F59E0B',
    roughness: 0.26,
    metalness: 0.72,
    emissive: '#B45309',
    emissiveIntensity: 0.22,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.78,
    metalness: 0.08,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.14, 48), baseMat);
  base.position.y = -0.072;
  base.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, 0.022, 12, 64), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.004;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.014, 48), topMat);
  cap.position.y = -0.008;
  cap.receiveShadow = true;

  group.add(base, rim, cap);
  return group;
}

/**
 * Re-imports the exact exported GLB bytes via Three.js GLTFLoader,
 * sets up RoomEnvironment + ACESFilmicToneMapping + 3-point studio lighting,
 * and captures each requested camera angle and animation pose.
 */
export async function renderGlbShots(
  glbBuffer: ArrayBuffer,
  shots: RenderShotSpec[],
  options: { width?: number; height?: number; poseSheetShots?: RenderShotSpec[] } = {},
): Promise<AuthorExportResult> {
  const width = options.width ?? 960;
  const height = options.height ?? 960;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xDCEBFF, 0x6A3A2B, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xFFF3DE, 2.35);
  keyLight.position.set(3.4, 5.2, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -2.6;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x93C5FD, 1.05);
  fillLight.position.set(-4.0, 2.6, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xFF9F5A, 1.65);
  rimLight.position.set(-1.2, 3.4, -4.2);
  scene.add(rimLight);

  const loader = new GLTFLoader();
  const gltf = await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>((resolve, reject) => {
    loader.parse(glbBuffer, '', resolve, reject);
  });

  const model = gltf.scene;
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if ((m as THREE.MeshStandardMaterial).envMapIntensity !== undefined) {
          (m as THREE.MeshStandardMaterial).envMapIntensity = 0.95;
        }
      }
    }
  });
  scene.add(model);

  const mixer = new THREE.AnimationMixer(model);

  // Measure neutral pose bounds
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.5);

  const shadowTex = createRadialContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(size.x, size.z) * 1.15, Math.max(size.x, size.z) * 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(center.x, 0.002, center.z);
  scene.add(shadowPlane);

  const pedestal = createStudioPedestal(Math.max(size.x, size.z) * 0.72 + 0.25);
  pedestal.position.set(center.x, 0, center.z);
  scene.add(pedestal);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 50);

  const captureShot = (shot: RenderShotSpec): string => {
    mixer.stopAllAction();
    if (shot.clipName) {
      const clip = gltf.animations.find((c) => c.name === shot.clipName);
      if (!clip) throw new Error(`Animation clip "${shot.clipName}" missing from GLB`);
      const action = mixer.clipAction(clip);
      action.reset().play();
      mixer.setTime(shot.clipTime ?? clip.duration * 0.5);
    } else {
      // Reset to bind pose
      model.traverse((o) => {
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
          (o as THREE.SkinnedMesh).skeleton.pose();
        }
        const m = o as THREE.Mesh;
        if (m.morphTargetInfluences) m.morphTargetInfluences.fill(0);
      });
    }
    model.updateMatrixWorld(true);

    if (shot.background === 'podium') {
      scene.background = new THREE.Color('#0B132B');
      pedestal.visible = true;
      shadowPlane.visible = true;
    } else {
      scene.background = new THREE.Color('#E2E8F0');
      pedestal.visible = false;
      shadowPlane.visible = true;
    }

    const az = THREE.MathUtils.degToRad(shot.azimuthDeg);
    const el = THREE.MathUtils.degToRad(shot.elevationDeg);
    const dist = maxDim * (shot.distanceMul ?? 2.38);
    const lookY = center.y * 0.90;

    camera.position.set(
      center.x + Math.sin(az) * Math.cos(el) * dist,
      lookY + Math.sin(el) * dist,
      center.z + Math.cos(az) * Math.cos(el) * dist,
    );
    camera.lookAt(center.x, lookY, center.z);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  };

  const renders: Array<{ filename: string; dataUrl: string }> = [];
  for (const shot of shots) {
    renders.push({ filename: shot.filename, dataUrl: captureShot(shot) });
  }

  let posesSheetDataUrl: string | undefined;
  if (options.poseSheetShots && options.poseSheetShots.length > 0) {
    const cols = 2;
    const rows = Math.ceil(options.poseSheetShots.length / cols);
    const tileW = 540;
    const tileH = 540;
    const sheet = document.createElement('canvas');
    sheet.width = cols * tileW;
    sheet.height = rows * tileH;
    const sCtx = sheet.getContext('2d')!;
    sCtx.fillStyle = '#0F172A';
    sCtx.fillRect(0, 0, sheet.width, sheet.height);

    for (let idx = 0; idx < options.poseSheetShots.length; idx++) {
      const pShot = options.poseSheetShots[idx];
      const url = captureShot(pShot);
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = url;
      });
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = col * tileW;
      const y = row * tileH;
      sCtx.drawImage(img, x, y, tileW, tileH);
      sCtx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      sCtx.fillRect(x + 14, y + 14, 240, 34);
      sCtx.fillStyle = '#F8FAFC';
      sCtx.font = '700 18px sans-serif';
      sCtx.fillText(pShot.clipName || pShot.filename, x + 26, y + 37);
    }
    posesSheetDataUrl = sheet.toDataURL('image/png');
  }

  envTex.dispose();
  shadowTex.dispose();
  renderer.dispose();

  return {
    glbBase64: arrayBufferToBase64(glbBuffer),
    renders,
    posesSheetDataUrl,
    bounds: {
      min: [box.min.x, box.min.y, box.min.z],
      max: [box.max.x, box.max.y, box.max.z],
      size: [size.x, size.y, size.z],
    },
  };
}
