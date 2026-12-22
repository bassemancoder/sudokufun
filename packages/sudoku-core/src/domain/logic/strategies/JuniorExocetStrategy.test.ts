import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { SudokuGrid } from '../../SudokuGrid'
import { LogicalBoard } from '../LogicalBoard'
import { JuniorExocetStrategy } from './JuniorExocetStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('JuniorExocetStrategy', () => {
  it('removes non-base digits from both targets under Rule 1', () => {
    const pattern = new Map<number, readonly number[]>([
      [0, [1, 2, 3]], [1, [1, 2, 3]],
      [12, [1, 2, 3, 4]], [24, [1, 2, 3, 5]],
      [21, [6]], [15, [7]],
      [29, [1, 8]], [30, [1, 8]], [33, [1, 8]],
      [38, [2, 8]], [39, [2, 8]], [42, [2, 8]],
      [47, [3, 8]], [48, [3, 8]], [51, [3, 8]],
    ])
    const board = createBoard(pattern)

    const step = new JuniorExocetStrategy().find(board)

    expect(step?.techniqueId).toBe('junior-exocet')
    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 12, digit: 4 },
      { cellIndex: 24, digit: 5 },
    ]))
  })

  it('rejects a base digit in a companion cell', () => {
    const pattern = new Map<number, readonly number[]>([
      [0, [1, 2, 3]], [1, [1, 2, 3]],
      [12, [1, 2, 3, 4]], [24, [1, 2, 3, 5]],
      [21, [1, 6]], [15, [7]],
      [29, [1, 8]], [30, [1, 8]], [33, [1, 8]],
      [38, [2, 8]], [39, [2, 8]], [42, [2, 8]],
      [47, [3, 8]], [48, [3, 8]], [51, [3, 8]],
    ])

    expect(new JuniorExocetStrategy().find(createBoard(pattern))).toBeNull()
  })

  it('matches SudokuWiki Rule 1 exemplar targets', () => {
    const grid = SudokuGrid.fromString(
      '007020004930000600600300000000000050200010008006900400003700900020050001000008000',
    )

    const step = new JuniorExocetStrategy().find(new LogicalBoard(grid))

    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 12, digit: 4 },
      { cellIndex: 24, digit: 2 },
      { cellIndex: 24, digit: 7 },
    ]))
  })
})

function createBoard(pattern: ReadonlyMap<number, readonly number[]>): LogicalBoard {
  const restrictions = Array.from(
    { length: SUDOKU.cellCount },
    (_, cell) => [cell, pattern.get(cell) ?? [8, 9]] as const,
  )
  return new StrategyTestBoard().create(restrictions)
}