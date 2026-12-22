import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { SueDeCoqStrategy } from './SueDeCoqStrategy'

describe('SueDeCoqStrategy', () => {
  it('eliminates candidates from both sectors in the basic variant', () => {
    const pattern = new Map<number, readonly number[]>([
      [54, [2, 4]],
      [55, [4, 5]],
      [56, [6, 7]],
      [60, [5, 6]],
      [72, [2, 7]],
      [61, [1, 5]],
      [73, [1, 2]],
      [64, [1, 4]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [1]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new SueDeCoqStrategy().find(board)

    expect(step?.techniqueId).toBe('sue-de-coq')
    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 61, digit: 5 },
      { cellIndex: 73, digit: 2 },
      { cellIndex: 64, digit: 4 },
    ]))
  })

  it('rejects support cells whose candidate sets overlap', () => {
    const pattern = new Map<number, readonly number[]>([
      [54, [2, 4]],
      [55, [4, 5]],
      [56, [6, 7]],
      [60, [5, 6]],
      [72, [2, 5]],
      [61, [1, 5]],
    ])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, pattern.get(cell) ?? [1]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    expect(new SueDeCoqStrategy().find(board)).toBeNull()
  })
})