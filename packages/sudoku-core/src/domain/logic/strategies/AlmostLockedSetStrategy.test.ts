import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { AlmostLockedSetStrategy } from './AlmostLockedSetStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('AlmostLockedSetStrategy', () => {
  it('applies the singly linked ALS-XZ elimination rule', () => {
    const pattern = new Map<number, readonly number[]>([
      [5, [7, 9]],
      [6, [6, 9]],
      [19, [7, 8]],
      [25, [6, 8]],
      [26, [8, 9]],
      [23, [2, 7]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [1]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new AlmostLockedSetStrategy().find(board)

    expect(step?.techniqueId).toBe('almost-locked-set')
    expect(step?.eliminations).toContainEqual({ cellIndex: 23, digit: 7 })
  })

  it('does not eliminate without a restricted common candidate', () => {
    const pattern = new Map<number, readonly number[]>([
      [5, [7, 9]],
      [6, [6, 9]],
      [19, [6, 7]],
      [25, [6, 8]],
      [26, [8, 9]],
      [23, [2, 7]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [1]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    expect(new AlmostLockedSetStrategy().find(board)).toBeNull()
  })
})