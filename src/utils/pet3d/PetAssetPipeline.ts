import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinnedScene } from 'three/addons/utils/SkeletonUtils.js';

export const PET_EVOLUTION_STAGES = [1, 3, 5, 8, 11, 15] as const;
export type PetEvolutionStage = (typeof PET_EVOLUTION_STAGES)[number];
export type PetRenderTier = 'low' | 'balanced' | 'high';

export interface PetStageAsset {
  /** Default model for devices without a tier-specific LOD. */
  model: string;
  /** Optional authored LOD model paths, relative to the manifest directory. */
  lod?: Partial<Record<PetRenderTier, string>>;
  /** Optional morph target name for GLBs that use a shared base mesh. */
  morphTarget?: string;
  /** Named clips available in this model, e.g. idle, blink, flap, landing. */
  animations?: Record<string, string>;
}

export interface PetAssetManifest {
  schemaVersion: 1;
  petId: string;
  revision: string;
  displayName: string;
  forwardAxis: '+Z' | '-Z' | '+X' | '-X';
  unitScale: number;
  groundOffset: number;
  stages: Partial<Record<PetEvolutionStage, PetStageAsset>>;
  /** Asset-level animation aliases shared across stages. */
  animations?: Record<string, string>;
}

export interface PetAssetInstance {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clips: readonly THREE.AnimationClip[];
  play(name: string, options?: { loop?: boolean; fadeSeconds?: number }): boolean;
  update(deltaSeconds: number): void;
  dispose(): void;
}

interface CachedGltf {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export function resolvePetEvolutionStage(level: number): PetEvolutionStage {
  const safeLevel = THREE.MathUtils.clamp(Math.round(level), 1, 15);
  let result: PetEvolutionStage = 1;
  for (const stage of PET_EVOLUTION_STAGES) {
    if (safeLevel >= stage) result = stage;
  }
  return result;
}

export function validatePetAssetManifest(manifest: unknown, source = 'unknown'): asserts manifest is PetAssetManifest {
  if (!manifest || typeof manifest !== 'object') throw new Error(`Invalid pet asset manifest: ${source}`);
  const value = manifest as Partial<PetAssetManifest>;
  if (value.schemaVersion !== 1 || typeof value.petId !== 'string' || !value.petId.trim() ||
      typeof value.revision !== 'string' || !value.revision.trim() ||
      typeof value.displayName !== 'string' || !value.displayName.trim()) {
    throw new Error(`Invalid pet manifest identity: ${source}`);
  }
  if (!['+Z', '-Z', '+X', '-X'].includes(value.forwardAxis ?? '') ||
      !Number.isFinite(value.unitScale) || (value.unitScale ?? 0) <= 0 ||
      !Number.isFinite(value.groundOffset)) {
    throw new Error(`Invalid pet transform metadata: ${value.petId}`);
  }
  if (!value.stages || typeof value.stages !== 'object') {
    throw new Error(`Pet manifest has no evolution stages: ${value.petId}`);
  }
  for (const stage of PET_EVOLUTION_STAGES) {
    const asset = value.stages[stage];
    if (!asset || typeof asset.model !== 'string' || !asset.model.trim()) {
      throw new Error(`Missing authored model for ${value.petId} at evolution stage ${stage}`);
    }
    for (const [tier, lodPath] of Object.entries(asset.lod ?? {})) {
      if (!['low', 'balanced', 'high'].includes(tier) || typeof lodPath !== 'string' || !lodPath.trim()) {
        throw new Error(`Invalid ${tier} LOD path for ${value.petId} at stage ${stage}`);
      }
    }
    if (asset.morphTarget !== undefined && typeof asset.morphTarget !== 'string') {
      throw new Error(`Invalid morph target for ${value.petId} at stage ${stage}`);
    }
  }
  const validateAliases = (aliases?: Record<string, string>) => {
    for (const [alias, clipName] of Object.entries(aliases ?? {})) {
      if (!alias.trim() || typeof clipName !== 'string' || !clipName.trim()) {
        throw new Error(`Invalid animation alias in pet manifest: ${value.petId}`);
      }
    }
  };
  validateAliases(value.animations);
  for (const stage of Object.values(value.stages)) validateAliases(stage?.animations);
}

function resolveAssetUrl(manifestUrl: string, assetPath: string): string {
  return new URL(assetPath, new URL('.', manifestUrl)).toString();
}

function applyMorphTarget(root: THREE.Object3D, targetName?: string) {
  if (!targetName) return;
  let applied = false;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    const index = mesh.morphTargetDictionary[targetName];
    if (index !== undefined) {
      mesh.morphTargetInfluences[index] = 1;
      applied = true;
    }
  });
  if (!applied) throw new Error(`Required morph target "${targetName}" is missing from the loaded pet model`);
}

function applyForwardAxis(root: THREE.Object3D, axis: PetAssetManifest['forwardAxis']) {
  const rotations: Record<PetAssetManifest['forwardAxis'], number> = {
    '+Z': 0,
    '-Z': Math.PI,
    '+X': -Math.PI / 2,
    '-X': Math.PI / 2,
  };
  root.rotation.y = rotations[axis];
}

/**
 * Renderer-scoped GLB pipeline. Decoded source scenes are cached; each visible pet
 * gets its own SkeletonUtils clone and AnimationMixer. Shared GPU resources are
 * released only when the owning pipeline is disposed.
 */
export class PetAssetPipeline {
  private readonly gltfLoader: GLTFLoader;
  private readonly ktx2Loader: KTX2Loader;
  private readonly cache = new Map<string, Promise<CachedGltf>>();
  private readonly activeInstances = new Set<PetAssetInstance>();
  private disposed = false;

  constructor(renderer: THREE.WebGLRenderer, decoderBasePath = '/three/') {
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath(new URL('basis/', new URL(decoderBasePath, window.location.origin)).toString());
    this.ktx2Loader.detectSupport(renderer);

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  async loadManifest(url: string): Promise<PetAssetManifest> {
    this.assertActive();
    const response = await fetch(url, { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Pet manifest request failed (${response.status}): ${url}`);
    const manifest = (await response.json()) as PetAssetManifest;
    this.validateManifest(manifest, url);
    return manifest;
  }

  async createInstance(
    manifest: PetAssetManifest,
    manifestUrl: string,
    level: number,
    tier: PetRenderTier,
  ): Promise<PetAssetInstance> {
    this.assertActive();
    this.validateManifest(manifest, manifest.petId);
    const stage = resolvePetEvolutionStage(level);
    const stageAsset = manifest.stages[stage];
    if (!stageAsset) throw new Error(`Missing stage ${stage} in pet manifest: ${manifest.petId}`);

    const selectedPath = stageAsset.lod?.[tier] ?? stageAsset.model;
    const url = resolveAssetUrl(manifestUrl, selectedPath);
    const source = await this.loadGltf(url);
    this.assertActive();

    const root = cloneSkinnedScene(source.scene);
    root.name = `${manifest.petId}-level-${Math.round(level)}`;
    root.scale.setScalar(manifest.unitScale);
    root.position.y = manifest.groundOffset;
    applyForwardAxis(root, manifest.forwardAxis);
    if (stageAsset.morphTarget) applyMorphTarget(root, stageAsset.morphTarget);

    const mixer = new THREE.AnimationMixer(root);
    const aliases = { ...manifest.animations, ...stageAsset.animations };
    const actions = new Map<string, THREE.AnimationAction>();
    for (const [alias, clipName] of Object.entries(aliases)) {
      const clip = source.animations.find((candidate) => candidate.name === clipName);
      if (clip) actions.set(alias, mixer.clipAction(clip));
    }

    let instanceDisposed = false;
    const instance: PetAssetInstance = {
      root,
      mixer,
      clips: source.animations,
      play: (name, options) => {
        if (instanceDisposed) return false;
        const action = actions.get(name);
        if (!action) return false;
        const fadeSeconds = THREE.MathUtils.clamp(options?.fadeSeconds ?? 0.18, 0, 2);
        for (const [otherName, other] of actions) {
          if (otherName !== name && other.isRunning()) other.fadeOut(fadeSeconds);
        }
        action.reset();
        action.setLoop(options?.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, options?.loop === false ? 1 : Infinity);
        action.clampWhenFinished = options?.loop === false;
        action.fadeIn(fadeSeconds).play();
        return true;
      },
      update: (deltaSeconds) => {
        if (!instanceDisposed) mixer.update(Math.max(0, Math.min(deltaSeconds, 0.1)));
      },
      dispose: () => {
        if (instanceDisposed) return;
        instanceDisposed = true;
        mixer.stopAllAction();
        mixer.uncacheRoot(root);
        root.removeFromParent();
        this.activeInstances.delete(instance);
      },
    };
    this.activeInstances.add(instance);
    return instance;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const instance of [...this.activeInstances]) instance.dispose();
    const disposed = new Set<THREE.Object3D>();
    for (const entry of this.cache.values()) {
      void entry.then(({ scene }) => {
        scene.traverse((object) => {
          if (disposed.has(object)) return;
          disposed.add(object);
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of materials) {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) value.dispose();
            }
            material.dispose();
          }
        });
      }).catch(() => undefined);
    }
    this.cache.clear();
    this.ktx2Loader.dispose();
  }

  private async loadGltf(url: string): Promise<CachedGltf> {
    const cached = this.cache.get(url);
    if (cached) return cached;
    const pending = this.gltfLoader.loadAsync(url).then((gltf) => ({
      scene: gltf.scene,
      animations: gltf.animations,
    }));
    this.cache.set(url, pending);
    try {
      return await pending;
    } catch (error) {
      this.cache.delete(url);
      throw error;
    }
  }

  private validateManifest(manifest: PetAssetManifest, source: string) {
    validatePetAssetManifest(manifest, source);
  }

  private assertActive() {
    if (this.disposed) throw new Error('PetAssetPipeline has already been disposed');
  }
}
