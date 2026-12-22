import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { HiddenUniqueRectangleStrategy } from './HiddenUniqueRectangleStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('HiddenUniqueRectangleStrategy', () => {
  it('removes the other rectangle digit from the opposite corner', () => {
    const restrictions: (readonly [number, readonly number[]])[] = [
      [0, [1, 2]],
      [3, [1, 2, 3]],
      [9, [1, 2, 4]],
      [12, [1, 2, 5]],
      ...Array.from({ length: SUDOKU.size }, (_, column) => {
        const cell = 9 + column
        return [cell, [0, 3, 9, 12].includes(cell) ? [1, 2, 4, 5] : [3, 4]] as const
      }),
      ...Array.from({ length: SUDOKU.size }, (_, row) => {
        const cell = row * SUDOKU.size + 3
        return [cell, [0, 3, 9, 12].includes(cell) ? [1, 2, 3, 5] : [3, 4]] as const
      }),
    ]
    const board = new StrategyTestBoard().create(restrictions)

    const step = new HiddenUniqueRectangleStrategy().find(board)

    expect(step?.techniqueId).toBe('hidden-unique-rectangle')
    expect(step?.eliminations).toContainEqual({ cellIndex: 12, digit: 2 })
  })
})