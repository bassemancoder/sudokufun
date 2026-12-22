import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '@sudokufun/core/model'
import { RemainingDigitCounter } from './RemainingDigitCounter'

const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('RemainingDigitCounter', () => {
  it('counts unresolved solution positions and ignores wrong duplicate entries', () => {
    const solution = SudokuGrid.fromString(SOLUTION)
    const values = [...solution.getValues()]
    values[0] = 0
    values[1] = 5

    const remaining = new RemainingDigitCounter().count(values, solution)

    expect(remaining[5]).toBe(1)
    expect(remaining[3]).toBe(1)
    expect(remaining[4]).toBe(0)
  })

  it('finds the next incomplete digit with wraparound', () => {
    const counter = new RemainingDigitCounter()
    const remaining = [0, 0, 2, 0, 0, 0, 0, 0, 3, 0]

    expect(counter.findNextIncomplete(remaining, 6)).toBe(8)
    expect(counter.findNextIncomplete(remaining, 9)).toBe(2)
    expect(counter.findNextIncomplete(Array<number>(10).fill(0), 4)).toBeNull()
  })
})