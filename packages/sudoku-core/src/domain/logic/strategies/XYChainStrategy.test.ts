import { describe, expect, it } from 'vitest'
import { StrategyTestBoard } from './StrategyTestBoard'
import { XYChainStrategy } from './XYChainStrategy'

describe('XYChainStrategy', () => {
  it('eliminates the endpoint candidate through an alternating bivalue chain', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 2]],
      [3, [2, 3]],
      [30, [3, 1]],
      [27, [1, 4]],
    ])

    const step = new XYChainStrategy().find(board)

    expect(step?.techniqueId).toBe('xy-chain')
    expect(step?.premiseCells).toEqual([0, 3, 30])
    expect(step?.eliminations).toContainEqual({ cellIndex: 27, digit: 1 })
  })
})