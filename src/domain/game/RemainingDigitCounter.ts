import { SUDOKU } from '../../constants'
import { SudokuGrid } from '@sudokufun/core/model'

export class RemainingDigitCounter {
  public count(values: readonly number[], solution: SudokuGrid): readonly number[] {
    const remaining = Array<number>(SUDOKU.size + 1).fill(0)
    values.forEach((value, cellIndex) => {
      const solutionDigit = solution.getValue(cellIndex)
      if (value !== solutionDigit) remaining[solutionDigit] += 1
    })
    return remaining
  }

  public findNextIncomplete(
    remainingByDigit: readonly number[],
    currentDigit: number,
  ): number | null {
    for (let offset = 1; offset <= SUDOKU.size; offset += 1) {
      const candidate = ((currentDigit - 1 + offset) % SUDOKU.size) + 1
      if (remainingByDigit[candidate] > 0) return candidate
    }
    return null
  }
}