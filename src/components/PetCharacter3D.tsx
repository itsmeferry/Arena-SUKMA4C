import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  PetAssetPipeline,
  type PetAssetInstance,
  type PetRenderTier,
} from '../utils/pet3d/PetAssetPipeline';
import { resolvePetRenderProfile } from '../utils/pet3d/PetRenderProfiles';

export interface PetCharacter3DProps {
  manifestUrl: string;
  level: number;
  tier?: PetRenderTier;
  animation?: string;
  reducedMotion?: boolean;
  staticRender?: boolean;
  className?: string;
  onReady?: (instance: PetAssetInstance) => void;
  onError?: (error: Error) => void;
}

/**
 * Production GLB viewport. The same component is intended to be reused by
 * RawatPet, avatar studio, podium and snapshot capture to prevent visual drift.
 * The caller owns fallback UI when onError is raised.
 */
export function PetCharacter3D({
  manifestUrl,
  level,
  tier = 'balanced',
  animation = 'idle',
  reducedMotion = false,
  staticRender = false,
  className = 'h-64 w-full',
  onReady,
  onError,
}: PetCharacter3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let frameId = 0;
    let lastFrame = 0;
    let instance: PetAssetInstance | null = null;
    let pipeline: PetAssetPipeline | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let renderer: THREE.WebGLRenderer | null = null;

    const profile = resolvePetRenderProfile(tier, reducedMotion);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
    camera.position.set(3.2, 2.35, 4.8);

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: profile.tier !== 'low',
        powerPreference: 'high-performance',
        preserveDrawingBuffer: staticRender,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = profile.enableDynamicShadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap));
      host.replaceChildren(renderer.domElement);
      pipeline = new PetAssetPipeline(renderer);

      const hemisphere = new THREE.HemisphereLight(0xDCEBFF, 0x6A3525, 2.0);
      scene.add(hemisphere);

      const key = new THREE.DirectionalLight(0xFFF0D8, 3.0);
      key.position.set(3.5, 5.5, 4.5);
      key.castShadow = profile.enableDynamicShadows;
      key.shadow.mapSize.set(1024, 1024);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0x8FC8FF, 1.35);
      fill.position.set(-4, 2.5, 2.0);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xFF9B52, 2.1);
      rim.position.set(0.5, 3.0, -4.0);
      scene.add(rim);

      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(2.4, 48),
        new THREE.MeshStandardMaterial({ color: 0x24344C, roughness: 0.92, metalness: 0.02 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.015;
      ground.receiveShadow = profile.enableDynamicShadows;
      scene.add(ground);

      const resize = () => {
        if (!renderer || disposed) return;
        const width = Math.max(1, host.clientWidth);
        const height = Math.max(1, host.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
      };
      resize();
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);

      const renderFrame = (time: number) => {
        if (disposed || !renderer) return;
        const delta = lastFrame ? Math.min((time - lastFrame) / 1000, 0.1) : 0;
        lastFrame = time;
        if (!reducedMotion) instance?.update(delta);
        renderer.render(scene, camera);
        if (!staticRender) frameId = window.requestAnimationFrame(renderFrame);
      };

      void (async () => {
        try {
          const activePipeline = pipeline;
          if (!activePipeline) return;
          const manifest = await activePipeline.loadManifest(manifestUrl);
          const loaded = await activePipeline.createInstance(manifest, manifestUrl, level, tier);
          if (disposed) {
            loaded.dispose();
            return;
          }
          instance = loaded;
          const bounds = new THREE.Box3().setFromObject(loaded.root);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());
          const maxDimension = Math.max(size.x, size.y, size.z, 1);
          loaded.root.position.x -= center.x;
          loaded.root.position.z -= center.z;
          loaded.root.position.y -= bounds.min.y;
          camera.position.set(maxDimension * 1.05, maxDimension * 0.68, maxDimension * 1.8);
          camera.lookAt(0, maxDimension * 0.43, 0);
          camera.near = Math.max(0.01, maxDimension / 100);
          camera.far = maxDimension * 30;
          camera.updateProjectionMatrix();
          scene.add(loaded.root);
          loaded.play(animation, { loop: true });
          onReady?.(loaded);
          resize();
          if (staticRender) renderer?.render(scene, camera);
          else frameId = window.requestAnimationFrame(renderFrame);
        } catch (cause) {
          if (!disposed) onError?.(cause instanceof Error ? cause : new Error(String(cause)));
        }
      })();
    } catch (cause) {
      onError?.(cause instanceof Error ? cause : new Error(String(cause)));
    }

    return () => {
      disposed = true;
      if (frameId) window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      instance?.dispose();
      pipeline?.dispose();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || mesh === instance?.root) return;
        mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        materials.forEach((material) => material.dispose());
      });
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, [manifestUrl, level, tier, animation, reducedMotion, staticRender, onReady, onError]);

  return <div ref={hostRef} className={className} role="img" aria-label={`3D pet preview, level ${level}`} />;
}
