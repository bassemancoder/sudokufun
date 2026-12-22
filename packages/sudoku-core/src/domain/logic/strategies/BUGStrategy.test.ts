import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { BUGStrategy } from './BUGStrategy'
import { StrategyTestBoard } from './StrategyTestBoard'

const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('BUGStrategy', () => {
  it('places the extra candidate in a BUG+1 pivot', () => {
    const pivotCell = 0
    const restrictions = [...SOLUTION].map((value, cellIndex) => {
      const digit = Number(value)
      const candidates = [digit, nextDigit(digit)]
      if (cellIndex === pivotCell) candidates.push(nextDigit(nextDigit(digit)))
      return [cellIndex, candidates] as const
    })
    const board = new StrategyTestBoard().create(restrictions)

    const step = new BUGStrategy().find(board)

    expect(step?.techniqueId).toBe('bivalue-universal-grave')
    expect(step?.placement).toEqual({ cellIndex: pivotCell, digit: 7 })
    expect(step?.eliminations).toEqual([])
  })
})

function nextDigit(digit: number): number {
  return (digit % SUDOKU.size) + 1
}