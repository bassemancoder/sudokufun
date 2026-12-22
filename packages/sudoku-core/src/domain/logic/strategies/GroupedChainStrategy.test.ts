import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { GroupedChainStrategy } from './GroupedChainStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('GroupedChainStrategy', () => {
  it('uses group endpoints in a strong-ended alternating chain', () => {
    const oneCells = new Set([0, 1, 8, 20, 22, 58, 60, 62, 71])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, oneCells.has(cell) ? [1, 2] : [2]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new GroupedChainStrategy().find(board)

    expect(step?.techniqueId).toBe('grouped-chain')
    expect(step?.eliminations).toContainEqual({ cellIndex: 8, digit: 1 })
    expect(step?.chainDepth).toBeGreaterThanOrEqual(4)
  })

  it('does not classify an ordinary chain without group nodes', () => {
    const oneCells = new Set([0, 8, 20, 22, 58, 60, 62])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, oneCells.has(cell) ? [1, 2] : [2]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    expect(new GroupedChainStrategy().find(board)).toBeNull()
  })
})