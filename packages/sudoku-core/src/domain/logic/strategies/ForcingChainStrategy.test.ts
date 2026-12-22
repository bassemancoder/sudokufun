import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'
import { BranchPropagator, type BranchPropagationResult } from '../graph/BranchPropagator'
import type { LogicalBoard } from '../LogicalBoard'
import { ForcingChainStrategy } from './ForcingChainStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('ForcingChainStrategy', () => {
  it('records a common conclusion from every candidate of a cell', () => {
    const board = createBoard(new Map([
      [0, [1, 2, 3]],
      [1, [4, 5]],
    ]))
    const propagator = new FixturePropagator({ cellIndex: 1, digit: 4 })

    const step = new ForcingChainStrategy('cell', propagator).find(board)

    expect(step?.techniqueId).toBe('cell-forcing-chain')
    expect(step?.eliminations).toContainEqual({ cellIndex: 1, digit: 4 })
    expect(step?.branches).toHaveLength(3)
  })

  it('records a common conclusion from every location of a house digit', () => {
    const board = createBoard(new Map([
      [0, [1, 2]], [1, [1, 2]], [2, [1, 2]],
      [9, [3, 6]],
    ]))
    const propagator = new FixturePropagator({ cellIndex: 9, digit: 3 })

    const step = new ForcingChainStrategy('unit', propagator).find(board)

    expect(step?.techniqueId).toBe('unit-forcing-chain')
    expect(step?.eliminations).toContainEqual({ cellIndex: 9, digit: 3 })
    expect(step?.branches).toHaveLength(3)
  })

  it('rejects an assumption whose branch produces a contradiction', () => {
    const board = createBoard(new Map([[0, [1, 2]]]))
    const propagator = new FixturePropagator(null, true)

    const step = new ForcingChainStrategy('contradiction', propagator).find(board)

    expect(step?.techniqueId).toBe('contradiction-forcing-chain')
    expect(step?.eliminations).toContainEqual({ cellIndex: 0, digit: 1 })
    expect(step?.branches?.[0].contradiction).toBe(true)
  })
})

class FixturePropagator extends BranchPropagator {
  private readonly conclusion: CandidateChange | null
  private readonly contradictTrueAssumption: boolean

  public constructor(conclusion: CandidateChange | null, contradictTrueAssumption = false) {
    super([])
    this.conclusion = conclusion
    this.contradictTrueAssumption = contradictTrueAssumption
  }

  public override propagate(
    source: LogicalBoard,
    assumption: CandidateChange & { readonly isTrue: boolean },
  ): BranchPropagationResult {
    const board = source.clone()
    if (this.contradictTrueAssumption && assumption.isTrue) {
      return { board, steps: [], contradiction: true }
    }
    if (this.conclusion === null) return { board, steps: [], contradiction: false }
    const step: LogicalStep = {
      techniqueId: TECHNIQUE_IDS.nakedSingle,
      difficulty: 'entry',
      premiseCells: [],
      eliminations: [this.conclusion],
      placement: null,
    }
    board.apply(step)
    return { board, steps: [step], contradiction: false }
  }
}

function createBoard(pattern: ReadonlyMap<number, readonly number[]>): LogicalBoard {
  const restrictions = Array.from(
    { length: SUDOKU.cellCount },
    (_, cell) => [cell, pattern.get(cell) ?? [4, 5]] as const,
  )
  return new StrategyTestBoard().create(restrictions)
}
