import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { MultiColoringStrategy } from './MultiColoringStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('MultiColoringStrategy', () => {
  it('eliminates from a cell seeing opposite colors of two weakly linked clusters', () => {
    const oneCells = new Map<number, readonly number[]>([
      [0, [1, 2]],
      [9, [1, 3]],
      [2, [1, 4]],
      [20, [1, 5]],
      [4, [1, 7]],
      [19, [1, 6]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, oneCells.get(cell) ?? [2, 3]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new MultiColoringStrategy().find(board)

    expect(step?.techniqueId).toBe('multi-coloring')
    expect(step?.eliminations).toContainEqual({ cellIndex: 4, digit: 1 })
  })
})