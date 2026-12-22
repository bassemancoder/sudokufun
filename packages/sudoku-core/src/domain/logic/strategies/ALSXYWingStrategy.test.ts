import { describe, expect, it } from 'vitest'
import { ALSXYWingStrategy } from './ALSXYWingStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('ALSXYWingStrategy', () => {
  it('eliminates the endpoint common digit through two distinct RCCs', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 3]],
      [3, [1, 2]],
      [30, [2, 3]],
    ])

    const step = new ALSXYWingStrategy().find(board)

    expect(step?.techniqueId).toBe('als-xy-wing')
    expect(step?.premiseCells).toEqual(expect.arrayContaining([0, 3, 30]))
    expect(step?.eliminations).toContainEqual({ cellIndex: 27, digit: 3 })
  })

  it('rejects endpoint ALS groups without a common Z digit', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 3]],
      [3, [1, 2]],
      [30, [2, 4]],
    ])

    expect(new ALSXYWingStrategy().find(board)).toBeNull()
  })
})