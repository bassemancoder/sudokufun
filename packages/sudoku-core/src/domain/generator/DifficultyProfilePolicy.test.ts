import { describe, expect, it } from 'vitest'
import { TECHNIQUE_IDS } from '../logic/TechniqueRegistry'
import { DifficultyProfilePolicy } from './DifficultyProfilePolicy'

describe('DifficultyProfilePolicy', () => {
  const policy = new DifficultyProfilePolicy({
    medium: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
    hard: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
    expert: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
  })

  it('rejects medium profiles with fewer than three medium steps', () => {
    const histogram = {
      [TECHNIQUE_IDS.nakedSingle]: 40,
      [TECHNIQUE_IDS.nakedPair]: 1,
      [TECHNIQUE_IDS.xWing]: 1,
    }

    expect(policy.getProfile('medium', histogram)).toEqual({
      tierStepCount: 2,
      distinctTierTechniqueCount: 2,
    })
    expect(policy.accepts('medium', histogram)).toBe(false)
  })

  it('rejects medium profiles with only one medium technique', () => {
    expect(policy.accepts('medium', {
      [TECHNIQUE_IDS.hiddenSingle]: 12,
      [TECHNIQUE_IDS.xyWing]: 3,
    })).toBe(false)
  })

  it('accepts at least three medium steps across two techniques', () => {
    expect(policy.accepts('medium', {
      [TECHNIQUE_IDS.nakedSingle]: 30,
      [TECHNIQUE_IDS.nakedPair]: 2,
      [TECHNIQUE_IDS.skyscraper]: 1,
    })).toBe(true)
  })

  it('applies the same varied-step requirement to hard puzzles', () => {
    expect(policy.accepts('hard', {
      [TECHNIQUE_IDS.wWing]: 2,
      [TECHNIQUE_IDS.xyChain]: 1,
    })).toBe(true)
    expect(policy.accepts('hard', { [TECHNIQUE_IDS.wWing]: 3 })).toBe(false)
  })

  it('applies the same varied-step requirement to expert puzzles', () => {
    expect(policy.accepts('expert', {
      [TECHNIQUE_IDS.groupedChain]: 2,
      [TECHNIQUE_IDS.multiColoring]: 1,
    })).toBe(true)
    expect(policy.accepts('expert', {
      [TECHNIQUE_IDS.groupedChain]: 1,
      [TECHNIQUE_IDS.multiColoring]: 1,
    })).toBe(false)
  })

  it('does not constrain untargeted difficulty tiers', () => {
    expect(policy.accepts('master', { [TECHNIQUE_IDS.alsXyWing]: 1 })).toBe(true)
  })
})