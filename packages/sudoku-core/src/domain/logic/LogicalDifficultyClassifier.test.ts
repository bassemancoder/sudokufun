import { describe, expect, it } from 'vitest'
import type { LogicalSolveResult } from './LogicalStep'
import { LogicalDifficultyClassifier } from './LogicalDifficultyClassifier'

describe('LogicalDifficultyClassifier', () => {
  const classifier = new LogicalDifficultyClassifier()

  it('keeps ordinary Master traces in Master', () => {
    expect(classifier.classify(createResult(249, 8))).toBe('master')
    expect(classifier.classify(createResult(250, 7))).toBe('master')
  })

  it('requires both calibrated complexity floors for Impossible', () => {
    expect(classifier.classify(createResult(250, 8))).toBe('impossible')
  })

  it('reports the hardest technique and trace histogram', () => {
    const result = createResult(250, 8)

    expect(classifier.getHardestTechniqueId(result)).toBe('sk-loop')
    expect(classifier.getTechniqueHistogram(result)).toEqual({ 'sk-loop': 2 })
  })
})

function createResult(effortScore: number, maximumChainDepth: number): LogicalSolveResult {
  return {
    solved: true,
    difficulty: 'master',
    effortScore,
    maximumChainDepth,
    steps: [createStep(), createStep()],
  }
}

function createStep() {
  return {
    techniqueId: 'sk-loop' as const,
    difficulty: 'master' as const,
    premiseCells: [],
    eliminations: [{ cellIndex: 0, digit: 1 }],
    placement: null,
    chainDepth: 8,
  }
}