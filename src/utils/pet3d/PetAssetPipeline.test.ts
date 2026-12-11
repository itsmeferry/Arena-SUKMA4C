import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePetEvolutionStage } from './PetAssetPipeline';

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
