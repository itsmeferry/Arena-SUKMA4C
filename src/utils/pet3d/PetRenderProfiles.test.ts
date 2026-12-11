import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePetRenderProfile } from './PetRenderProfiles';
import { resolvePetEvolutionVisualProfile, resolvePetVfxBudget } from './PetEvolution';

test('low tier remains within conservative Android rendering budgets', () => {
  const profile = resolvePetRenderProfile('low');
  assert.equal(profile.pixelRatioCap, 1);
  assert.equal(profile.maxTextureSize, 1024);
  assert.equal(profile.enableDynamicShadows, false);
  assert.equal(profile.enablePostProcessing, false);
});

test('reduced motion disables expensive animated presentation effects', () => {
  const profile = resolvePetRenderProfile('high', true);
  assert.equal(profile.reducedMotion, true);
  assert.equal(profile.enableDynamicShadows, false);
  assert.equal(profile.enablePostProcessing, false);
  assert.equal(profile.maxParticles, 8);
  const vfx = resolvePetVfxBudget('high', true);
  assert.equal(vfx.maxLights, 0);
  assert.equal(vfx.bloomStrength, 0);
  assert.equal(vfx.maxParticles, 8);
});

test('evolution milestones change authored presentation capabilities', () => {
  assert.equal(resolvePetEvolutionVisualProfile(1).title, 'Starter');
  assert.equal(resolvePetEvolutionVisualProfile(3).title, 'Youngling');
  assert.equal(resolvePetEvolutionVisualProfile(8).wingVeinsEnabled, true);
  assert.equal(resolvePetEvolutionVisualProfile(11).haloCount, 1);
  assert.equal(resolvePetEvolutionVisualProfile(15).haloCount, 2);
});
