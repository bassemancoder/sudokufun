import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { TwoStringKiteStrategy } from './TwoStringKiteStrategy'

const DIGIT = 1
const ROW_STRING = [0, 5]
const COLUMN_STRING = [10, 28]
const TARGET = 32

describe('TwoStringKiteStrategy', () => {
  it('eliminates a digit from a peer of both opposite endpoints', () => {
    const step = new TwoStringKiteStrategy().find(createBoard(COLUMN_STRING))

    expect(step?.techniqueId).toBe('two-string-kite')
    expect(step?.premiseCells).toEqual([...ROW_STRING, ...COLUMN_STRING])
    expect(step?.eliminations).toContainEqual({ cellIndex: TARGET, digit: DIGIT })
  })

  it('rejects strings whose connectors do not share a box', () => {
    expect(new TwoStringKiteStrategy().find(createBoard([28, 55]))).toBeNull()
  })
})

function createBoard(columnString: readonly number[]) {
  const stringCells = new Set([...ROW_STRING, ...columnString])
  const rowRestrictions = Array.from(
    { length: SUDOKU.size },
    (_, column) => column,
  ).filter((cellIndex) => !stringCells.has(cellIndex))
  const columnRestrictions = Array.from(
    { length: SUDOKU.size },
    (_, row) => row * SUDOKU.size + 1,
  ).filter((cellIndex) => !stringCells.has(cellIndex))
  return new StrategyTestBoard().create(
    [...rowRestrictions, ...columnRestrictions].map((cellIndex) => [cellIndex, [2]] as const),
  )
}