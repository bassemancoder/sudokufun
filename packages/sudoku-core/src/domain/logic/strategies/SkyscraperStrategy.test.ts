import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { SkyscraperStrategy } from './SkyscraperStrategy'

const DIGIT = 1
const FIRST_STRING = [0, 3]
const SECOND_STRING = [18, 23]
const TARGET = 12

describe('SkyscraperStrategy', () => {
  it('eliminates a digit from cells seeing both roofs', () => {
    const step = new SkyscraperStrategy().find(createBoard(SECOND_STRING))

    expect(step?.techniqueId).toBe('skyscraper')
    expect(step?.premiseCells).toEqual([...FIRST_STRING, ...SECOND_STRING])
    expect(step?.eliminations).toContainEqual({ cellIndex: TARGET, digit: DIGIT })
  })

  it('rejects strings without one aligned base', () => {
    expect(new SkyscraperStrategy().find(createBoard([20, 23]))).toBeNull()
  })
})

function createBoard(secondString: readonly number[]) {
  const stringCells = new Set([...FIRST_STRING, ...secondString])
  const restrictions = [0, 2].flatMap((row) =>
    Array.from({ length: SUDOKU.size }, (_, column) => row * SUDOKU.size + column)
      .filter((cellIndex) => !stringCells.has(cellIndex))
      .map((cellIndex) => [cellIndex, [2]] as const),
  )
  return new StrategyTestBoard().create(restrictions)
}