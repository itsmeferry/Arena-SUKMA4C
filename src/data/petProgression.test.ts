import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PET_EVOLUTION_MILESTONE_LEVELS,
  PET_MAX_LEVEL,
  PET_ULTIMATE_XP,
  PET_XP_PER_LEVEL,
  getPetEvolutionStage,
  getPetFeedXpGain,
} from './engagementCatalog';
import { PET_META } from './shopCatalog';

test('pet level boundaries are deterministic from cumulative XP', () => {
  const cases: Array<[number, number]> = [
    [0, 1],
    [69, 1],
    [70, 2],
    [139, 2],
    [140, 3],
    [279, 4],
    [280, 5],
    [489, 7],
    [490, 8],
    [699, 10],
    [700, 11],
    [979, 14],
    [980, 15],
    [1500, 15],
  ];
  for (const [xp, expectedLevel] of cases) {
    assert.equal(getPetEvolutionStage(xp).level, expectedLevel, `XP ${xp}`);
  }
});

test('milestone rewards unlock only at their defined levels', () => {
  assert.deepEqual(PET_EVOLUTION_MILESTONE_LEVELS, [3, 5, 8, 11, 15]);
  assert.deepEqual(getPetEvolutionStage(139).unlockedMilestoneLevels, []);
  assert.deepEqual(getPetEvolutionStage(140).unlockedMilestoneLevels, [3]);
  assert.deepEqual(getPetEvolutionStage(280).unlockedMilestoneLevels, [3, 5]);
  assert.deepEqual(getPetEvolutionStage(980).unlockedMilestoneLevels, [3, 5, 8, 11, 15]);
});

test('Ultimate is a hard cap and progress is full at the cap', () => {
  const ultimate = getPetEvolutionStage(PET_ULTIMATE_XP);
  assert.equal(PET_MAX_LEVEL, 15);
  assert.equal(PET_ULTIMATE_XP, 14 * PET_XP_PER_LEVEL);
  assert.equal(ultimate.level, 15);
  assert.equal(ultimate.isUltimate, true);
  assert.equal(ultimate.nextLevelXp, null);
  assert.equal(ultimate.progressPct, 100);
  assert.equal(getPetEvolutionStage(PET_ULTIMATE_XP + 500).level, 15);
});

test('the unchanged feeding grant reaches Ultimate in 28 feeds', () => {
  const totalXp = 28 * 35;
  assert.equal(totalXp, PET_ULTIMATE_XP);
  assert.equal(getPetEvolutionStage(totalXp).level, PET_MAX_LEVEL);
});


test('feed XP is capped exactly at Ultimate and stops after the cap', () => {
  assert.equal(getPetFeedXpGain(0), 35);
  assert.equal(getPetFeedXpGain(945), 35);
  assert.equal(getPetFeedXpGain(960), 20);
  assert.equal(getPetFeedXpGain(980), 0);
  assert.equal(getPetFeedXpGain(1200), 0);
});


test('the 12 existing pet catalog IDs remain stable', () => {
  assert.deepEqual(Object.keys(PET_META).sort(), [
    'pet_camel_pai',
    'pet_canary_music',
    'pet_chameleon_ipas',
    'pet_cheetah_pjok',
    'pet_deer_jawa',
    'pet_dove_indo',
    'pet_dragon_fire',
    'pet_fox_eng',
    'pet_garuda_pkn',
    'pet_golden_lion',
    'pet_owl_math',
    'pet_phoenix_prism',
  ]);
});
