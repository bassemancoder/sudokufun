import { describe, expect, it } from 'vitest'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { BranchPropagator, type BranchPropagationResult } from '../graph/BranchPropagator'
import { DynamicStrongChainStrategy } from './DynamicStrongChainStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('DynamicStrongChainStrategy', () => {
  it('places a value reached by both recorded assumption branches', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 2]],
      [1, [3, 4]],
    ])
    const strategy = new DynamicStrongChainStrategy(new ConvergingPropagator())

    const step = strategy.find(board)

    expect(step?.techniqueId).toBe('dynamic-strong-chain')
    expect(step?.placement).toEqual({ cellIndex: 1, digit: 3 })
    expect(step?.branches).toHaveLength(2)
    expect(step?.chainDepth).toBe(2)
  })
})

class ConvergingPropagator extends BranchPropagator {
  public constructor() {
    super([])
  }

  public override propagate(source: LogicalBoard): BranchPropagationResult {
    const board = source.clone()
    const step = createPlacementStep()
    board.apply(step)
    return { board, steps: [step], contradiction: false }
  }
}

function createPlacementStep(): LogicalStep {
  return {
    techniqueId: 'hidden-single',
    difficulty: 'easy',
    premiseCells: [1],
    eliminations: [],
    placement: { cellIndex: 1, digit: 3 },
  }
}