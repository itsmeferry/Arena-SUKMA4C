import type { PetRenderTier } from './PetAssetPipeline';

export interface PetRenderProfile {
  tier: PetRenderTier;
  pixelRatioCap: number;
  maxTextureSize: number;
  maxParticles: number;
  enableDynamicShadows: boolean;
  enablePostProcessing: boolean;
  reducedMotion: boolean;
}

const PROFILES: Record<PetRenderTier, Omit<PetRenderProfile, 'tier' | 'reducedMotion'>> = {
  low: { pixelRatioCap: 1, maxTextureSize: 1024, maxParticles: 12, enableDynamicShadows: false, enablePostProcessing: false },
  balanced: { pixelRatioCap: 1.35, maxTextureSize: 2048, maxParticles: 36, enableDynamicShadows: false, enablePostProcessing: false },
  high: { pixelRatioCap: 1.75, maxTextureSize: 4096, maxParticles: 96, enableDynamicShadows: true, enablePostProcessing: true },
};

export function resolvePetRenderProfile(tier: PetRenderTier, reducedMotion = false): PetRenderProfile {
  const profile = PROFILES[tier];
  return {
    tier,
    ...profile,
    reducedMotion,
    maxParticles: reducedMotion ? Math.min(profile.maxParticles, 8) : profile.maxParticles,
    enableDynamicShadows: reducedMotion ? false : profile.enableDynamicShadows,
    enablePostProcessing: reducedMotion ? false : profile.enablePostProcessing,
  };
}
