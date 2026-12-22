import { describe, expect, it } from 'vitest'
import { StrategyTestBoard } from './StrategyTestBoard'
import { XYZWingStrategy } from './XYZWingStrategy'

describe('XYZWingStrategy', () => {
  it('eliminates the shared Z candidate from cells seeing pivot and both wings', () => {
    const board = new StrategyTestBoard().create([
      [10, [1, 2, 3]],
      [11, [1, 3]],
      [19, [2, 3]],
      [20, [3, 4]],
    ])

    const step = new XYZWingStrategy().find(board)

    expect(step?.techniqueId).toBe('xyz-wing')
    expect(step?.premiseCells).toEqual([10, 11, 19])
    expect(step?.eliminations).toContainEqual({ cellIndex: 20, digit: 3 })
  })
})