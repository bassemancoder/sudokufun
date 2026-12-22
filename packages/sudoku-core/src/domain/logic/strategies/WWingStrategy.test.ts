import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { WWingStrategy } from './WWingStrategy'

describe('WWingStrategy', () => {
  it('uses a bilocal strong link to eliminate from common wing peers', () => {
    const bridgeColumn = Array.from({ length: SUDOKU.size }, (_, row) => row * SUDOKU.size + 3)
    const restrictions: (readonly [number, readonly number[]])[] = [
      [0, [1, 2]],
      [40, [1, 2]],
      [4, [2, 3]],
      ...bridgeColumn.map((cellIndex) => [
        cellIndex,
        cellIndex === 3 || cellIndex === 39 ? [1, 3] : [3, 4],
      ] as const),
    ]
    const board = new StrategyTestBoard().create(restrictions)

    const step = new WWingStrategy().find(board)

    expect(step?.techniqueId).toBe('w-wing')
    expect(step?.premiseCells).toEqual([0, 3, 39, 40])
    expect(step?.eliminations).toContainEqual({ cellIndex: 4, digit: 2 })
  })
})