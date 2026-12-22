import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { TridagonStrategy } from './TridagonStrategy'

describe('TridagonStrategy', () => {
  it('removes the triple from a single guardian in a 3-to-1 parity pattern', () => {
    const tripleCells = new Set([0, 10, 20, 3, 13, 23, 27, 37, 47, 30, 41, 49])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, tripleCells.has(cell) ? (cell === 30 ? [1, 2, 3, 4] : [1, 2, 3]) : [5, 6]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    const step = new TridagonStrategy().find(board)

    expect(step?.techniqueId).toBe('tridagons')
    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 30, digit: 1 },
      { cellIndex: 30, digit: 2 },
      { cellIndex: 30, digit: 3 },
    ]))
  })

  it('rejects four box patterns with the same parity', () => {
    const tripleCells = new Set([0, 10, 20, 3, 13, 23, 27, 37, 47, 30, 40, 50])
    const restrictions = Array.from(
      { length: SUDOKU.cellCount },
      (_, cell) => [cell, tripleCells.has(cell) ? (cell === 30 ? [1, 2, 3, 4] : [1, 2, 3]) : [5, 6]] as const,
    )
    const board = new StrategyTestBoard().create(restrictions)

    expect(new TridagonStrategy().find(board)).toBeNull()
  })
})