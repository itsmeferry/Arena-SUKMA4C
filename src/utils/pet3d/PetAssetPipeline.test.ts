import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePetEvolutionStage, validatePetAssetManifest } from './PetAssetPipeline';

test('resolves all six authored pet evolution stages', () => {
  assert.equal(resolvePetEvolutionStage(1), 1);
  assert.equal(resolvePetEvolutionStage(2), 1);
  assert.equal(resolvePetEvolutionStage(3), 3);
  assert.equal(resolvePetEvolutionStage(4), 3);
  assert.equal(resolvePetEvolutionStage(5), 5);
  assert.equal(resolvePetEvolutionStage(7), 5);
  assert.equal(resolvePetEvolutionStage(8), 8);
  assert.equal(resolvePetEvolutionStage(10), 8);
  assert.equal(resolvePetEvolutionStage(11), 11);
  assert.equal(resolvePetEvolutionStage(14), 11);
  assert.equal(resolvePetEvolutionStage(15), 15);
});

test('clamps and rounds invalid evolution inputs safely', () => {
  assert.equal(resolvePetEvolutionStage(-20), 1);
  assert.equal(resolvePetEvolutionStage(0), 1);
  assert.equal(resolvePetEvolutionStage(2.6), 3);
  assert.equal(resolvePetEvolutionStage(14.8), 15);
  assert.equal(resolvePetEvolutionStage(100), 15);
});

function validManifest() {
  return {
    schemaVersion: 1,
    petId: 'pet_dragon_fire',
    revision: 'naga-api-test-001',
    displayName: 'Naga Api',
    forwardAxis: '+Z',
    unitScale: 1,
    groundOffset: 0,
    stages: {
      1: { model: 'starter.glb' },
      3: { model: 'youngling.glb' },
      5: { model: 'awakened.glb' },
      8: { model: 'ascendant.glb' },
      11: { model: 'mythic.glb' },
      15: { model: 'ultimate.glb', lod: { low: 'ultimate-low.glb', balanced: 'ultimate-mid.glb' } },
    },
    animations: { idle: 'Idle_Grounded', walk: 'Walk' },
  };
}

test('accepts a complete six-stage GLB manifest', () => {
  assert.doesNotThrow(() => validatePetAssetManifest(validManifest()));
});

test('rejects manifests that omit an authored evolution form', () => {
  const manifest = validManifest();
  delete (manifest.stages as Record<number, unknown>)[15];
  assert.throws(() => validatePetAssetManifest(manifest), /Missing authored model.*stage 15/);
});

test('rejects invalid LOD tiers and empty animation aliases', () => {
  const invalidLod = validManifest();
  (invalidLod.stages[15] as { lod: Record<string, string> }).lod = { ultra: 'ultra.glb' };
  assert.throws(() => validatePetAssetManifest(invalidLod), /Invalid ultra LOD path/);

  const invalidAnimation = validManifest();
  (invalidAnimation.animations as Record<string, string>).idle = ' ';
  assert.throws(() => validatePetAssetManifest(invalidAnimation), /Invalid animation alias/);
});
