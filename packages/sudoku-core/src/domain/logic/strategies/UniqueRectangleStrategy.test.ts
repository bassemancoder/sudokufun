import { describe, expect, it } from 'vitest'
import { StrategyTestBoard } from './StrategyTestBoard'
import { UniqueRectangleStrategy } from './UniqueRectangleStrategy'

describe('UniqueRectangleStrategy', () => {
  it('removes the deadly pair from the Type 1 roof cell', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 2]],
      [3, [1, 2]],
      [9, [1, 2]],
      [12, [1, 2, 3]],
    ])

    const step = new UniqueRectangleStrategy().find(board)

    expect(step?.techniqueId).toBe('unique-rectangle')
    expect(step?.premiseCells).toEqual([0, 3, 9, 12])
    expect(step?.eliminations).toEqual([
      { cellIndex: 12, digit: 1 },
      { cellIndex: 12, digit: 2 },
    ])
  })
})