import * as THREE from 'three';
import { PET_EVOLUTION_STAGES, type PetEvolutionStage, type PetRenderTier } from './PetAssetPipeline';

export interface PetEvolutionVisualProfile {
  stage: PetEvolutionStage;
  title: 'Starter' | 'Youngling' | 'Awakened' | 'Ascendant' | 'Mythic' | 'Ultimate';
  /** Presentation budget only. Actual body silhouette comes from the authored stage GLB. */
  vfxIntensity: number;
  auraEnabled: boolean;
  wingVeinsEnabled: boolean;
  premiumArmorEnabled: boolean;
  haloCount: 0 | 1 | 2;
}

const PROFILES: Record<PetEvolutionStage, PetEvolutionVisualProfile> = {
  1: { stage: 1, title: 'Starter', vfxIntensity: 0.08, auraEnabled: false, wingVeinsEnabled: false, premiumArmorEnabled: false, haloCount: 0 },
  3: { stage: 3, title: 'Youngling', vfxIntensity: 0.18, auraEnabled: true, wingVeinsEnabled: false, premiumArmorEnabled: false, haloCount: 0 },
  5: { stage: 5, title: 'Awakened', vfxIntensity: 0.32, auraEnabled: true, wingVeinsEnabled: false, premiumArmorEnabled: false, haloCount: 0 },
  8: { stage: 8, title: 'Ascendant', vfxIntensity: 0.52, auraEnabled: true, wingVeinsEnabled: true, premiumArmorEnabled: false, haloCount: 0 },
  11: { stage: 11, title: 'Mythic', vfxIntensity: 0.76, auraEnabled: true, wingVeinsEnabled: true, premiumArmorEnabled: true, haloCount: 1 },
  15: { stage: 15, title: 'Ultimate', vfxIntensity: 1, auraEnabled: true, wingVeinsEnabled: true, premiumArmorEnabled: true, haloCount: 2 },
};

export function resolvePetEvolutionVisualProfile(level: number): PetEvolutionVisualProfile {
  const safe = THREE.MathUtils.clamp(Math.round(Number.isFinite(level) ? level : 1), 1, 15);
  let selected: PetEvolutionStage = PET_EVOLUTION_STAGES[0];
  for (const stage of PET_EVOLUTION_STAGES) if (safe >= stage) selected = stage;
  return PROFILES[selected];
}

export interface PetVfxBudget {
  maxParticles: number;
  maxLights: number;
  bloomStrength: number;
  enableDynamicShadows: boolean;
  pixelRatioCap: number;
}

const VFX_BUDGETS: Record<PetRenderTier, PetVfxBudget> = {
  low: { maxParticles: 12, maxLights: 0, bloomStrength: 0, enableDynamicShadows: false, pixelRatioCap: 1 },
  balanced: { maxParticles: 36, maxLights: 1, bloomStrength: 0.18, enableDynamicShadows: false, pixelRatioCap: 1.35 },
  high: { maxParticles: 96, maxLights: 2, bloomStrength: 0.32, enableDynamicShadows: true, pixelRatioCap: 1.75 },
};

export function resolvePetVfxBudget(tier: PetRenderTier, reducedMotion = false): PetVfxBudget {
  const base = VFX_BUDGETS[tier];
  return reducedMotion
    ? { ...base, maxParticles: Math.min(base.maxParticles, 8), maxLights: 0, bloomStrength: 0, enableDynamicShadows: false }
    : { ...base };
}
