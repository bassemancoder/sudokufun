import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { FinnedFishStrategy } from './FinnedFishStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

describe('FinnedFishStrategy', () => {
  it('finds a Finned X-Wing', () => {
    const board = createBoard([0, 1], [0, 3, 9, 12, 13])

    const step = new FinnedFishStrategy(2, false, 'medium').find(board)

    expect(step?.techniqueId).toBe('finned-x-wing')
    expect(step?.eliminations).toContainEqual({ cellIndex: 21, digit: 1 })
  })

  it('finds a Sashimi X-Wing with one missing core corner', () => {
    const board = createBoard([0, 1], [0, 3, 9, 13])

    const step = new FinnedFishStrategy(2, true, 'medium').find(board)

    expect(step?.techniqueId).toBe('sashimi-x-wing')
    expect(step?.eliminations).toContainEqual({ cellIndex: 21, digit: 1 })
  })

  it('finds a Finned Swordfish', () => {
    const board = createBoard([0, 3, 6], [0, 3, 27, 30, 54, 60, 61])

    const step = new FinnedFishStrategy(3, false, 'hard').find(board)

    expect(step?.techniqueId).toBe('finned-swordfish')
    expect(step?.eliminations).toContainEqual({ cellIndex: 69, digit: 1 })
  })

  it('finds a Sashimi Swordfish', () => {
    const board = createBoard([0, 3, 6], [0, 3, 6, 30, 33, 54, 61])

    const step = new FinnedFishStrategy(3, true, 'hard').find(board)

    expect(step?.techniqueId).toBe('sashimi-swordfish')
    expect(step?.eliminations).toContainEqual({ cellIndex: 69, digit: 1 })
  })

  it('finds a Finned Jellyfish', () => {
    const board = createBoard(
      [0, 2, 5, 8],
      [0, 2, 18, 23, 47, 53, 73, 77, 80],
    )

    const step = new FinnedFishStrategy(4, false, 'hard').find(board)

    expect(step?.techniqueId).toBe('finned-jellyfish')
    expect(step?.eliminations).toContainEqual({ cellIndex: 63, digit: 1 })
  })

  it('finds a Sashimi Jellyfish', () => {
    const board = createBoard(
      [0, 2, 5, 8],
      [0, 2, 18, 23, 47, 53, 73, 80],
    )

    const step = new FinnedFishStrategy(4, true, 'hard').find(board)

    expect(step?.techniqueId).toBe('sashimi-jellyfish')
    expect(step?.eliminations).toContainEqual({ cellIndex: 63, digit: 1 })
  })
})

function createBoard(baseRows: readonly number[], candidateCells: readonly number[]) {
  const candidateSet = new Set(candidateCells)
  const restrictions = baseRows.flatMap((rowIndex) =>
    Array.from({ length: SUDOKU.size }, (_, columnIndex) => {
      const cellIndex = rowIndex * SUDOKU.size + columnIndex
      return [cellIndex, candidateSet.has(cellIndex) ? [1, 9] : [8, 9]] as const
    }),
  )
  return new StrategyTestBoard().create(restrictions)
}