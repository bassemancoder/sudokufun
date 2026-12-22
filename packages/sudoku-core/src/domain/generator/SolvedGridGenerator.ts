import { SUDOKU } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { SeededRandom } from './SeededRandom'

export class SolvedGridGenerator {
  public generate(random: SeededRandom): SudokuGrid {
    const rowOrder = this.createHouseOrder(random)
    const columnOrder = this.createHouseOrder(random)
    const digits = random.shuffle(SUDOKU.digits)
    const values = rowOrder.flatMap((rowIndex) =>
      columnOrder.map((columnIndex) => digits[this.getPatternIndex(rowIndex, columnIndex)]),
    )
    return new SudokuGrid(values)
  }

  private createHouseOrder(random: SeededRandom): number[] {
    const groupIndexes = random.shuffle([0, 1, 2])
    return groupIndexes.flatMap((groupIndex) =>
      random.shuffle([0, 1, 2]).map((offset) => groupIndex * SUDOKU.boxSize + offset),
    )
  }

  private getPatternIndex(rowIndex: number, columnIndex: number): number {
    return (
      rowIndex * SUDOKU.boxSize +
      Math.floor(rowIndex / SUDOKU.boxSize) +
      columnIndex
    ) % SUDOKU.size
  }
}