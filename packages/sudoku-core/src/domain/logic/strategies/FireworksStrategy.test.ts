import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { FireworksStrategy } from './FireworksStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('FireworksStrategy', () => {
  it('locks a Triple Fireworks candidate set into its three cells', () => {
    const pattern = new Map<number, readonly number[]>([
      [0, [1, 2, 3]],
      [8, [1, 2, 3, 5]],
      [72, [1, 2, 3, 6]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [7]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new FireworksStrategy().find(board)

    expect(step?.techniqueId).toBe('fireworks')
    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 8, digit: 5 },
      { cellIndex: 72, digit: 6 },
    ]))
  })

  it('rejects a digit with two outside-box row positions', () => {
    const pattern = new Map<number, readonly number[]>([
      [0, [1, 2, 3]],
      [7, [1, 7]],
      [8, [1, 2, 3, 5]],
      [72, [1, 2, 3, 6]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [7]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    expect(new FireworksStrategy().find(board)).toBeNull()
  })
})