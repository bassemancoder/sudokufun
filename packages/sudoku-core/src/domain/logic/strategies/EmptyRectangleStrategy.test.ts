import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { EmptyRectangleStrategy } from './EmptyRectangleStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('EmptyRectangleStrategy', () => {
  it('combines a box row-column pattern with an external conjugate pair', () => {
    const withNine = new Map<number, readonly number[]>([
      [31, [2, 9]],
      [32, [3, 9]],
      [41, [4, 9]],
      [28, [5, 9]],
      [64, [6, 9]],
      [68, [7, 9]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, withNine.get(cell) ?? [1, 2]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new EmptyRectangleStrategy().find(board)

    expect(step?.techniqueId).toBe('empty-rectangle')
    expect(step?.eliminations).toContainEqual({ cellIndex: 68, digit: 9 })
  })

  it('does not eliminate through a row-only box pattern with no perpendicular arm', () => {
    const withNine = new Map<number, readonly number[]>([
      [31, [2, 9]],
      [32, [3, 9]],
      [28, [5, 9]],
      [64, [6, 9]],
      [68, [7, 9]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, withNine.get(cell) ?? [1, 2]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new EmptyRectangleStrategy().find(board)

    expect(step?.eliminations ?? []).not.toContainEqual({ cellIndex: 68, digit: 9 })
  })
})