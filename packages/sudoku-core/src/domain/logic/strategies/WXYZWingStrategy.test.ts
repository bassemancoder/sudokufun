import { describe, expect, it } from 'vitest'
import { StrategyTestBoard } from './StrategyTestBoard'
import { WXYZWingStrategy } from './WXYZWingStrategy'

describe('WXYZWingStrategy', () => {
  it('eliminates the non-restricted candidate seen by every occurrence', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 4]],
      [27, [1, 3]],
      [30, [2, 4]],
      [31, [2, 3]],
      [3, [4, 5]],
    ])

    const step = new WXYZWingStrategy().find(board)

    expect(step?.techniqueId).toBe('wxyz-wing')
    expect(step?.premiseCells).toEqual([0, 27, 30, 31])
    expect(step?.eliminations).toContainEqual({ cellIndex: 3, digit: 4 })
  })
})