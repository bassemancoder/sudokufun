import { EXACT_COVER, SUDOKU } from '../../constants'

export class ExactCoverMatrix {
  public readonly rowConstraints: readonly (readonly number[])[]
  public readonly constraintRows: readonly (readonly number[])[]

  public constructor() {
    const rowConstraints: number[][] = []
    const constraintRows = Array.from(
      { length: EXACT_COVER.constraintCount },
      () => [] as number[],
    )

    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      for (const digit of SUDOKU.digits) {
        const rowIndex = this.toCandidateRow(cellIndex, digit)
        const constraints = this.getConstraints(cellIndex, digit)
        rowConstraints[rowIndex] = constraints

        for (const constraint of constraints) {
          constraintRows[constraint].push(rowIndex)
        }
      }
    }

    this.rowConstraints = rowConstraints
    this.constraintRows = constraintRows
  }

  public toCandidateRow(cellIndex: number, digit: number): number {
    return cellIndex * SUDOKU.size + digit - 1
  }

  public fromCandidateRow(candidateRow: number): { cellIndex: number; digit: number } {
    return {
      cellIndex: Math.floor(candidateRow / SUDOKU.size),
      digit: (candidateRow % SUDOKU.size) + 1,
    }
  }

  private getConstraints(cellIndex: number, digit: number): number[] {
    const rowIndex = Math.floor(cellIndex / SUDOKU.size)
    const columnIndex = cellIndex % SUDOKU.size
    const boxIndex =
      Math.floor(rowIndex / SUDOKU.boxSize) * SUDOKU.boxSize +
      Math.floor(columnIndex / SUDOKU.boxSize)
    const digitOffset = digit - 1
    const cellConstraint = cellIndex
    const rowConstraint = SUDOKU.cellCount + rowIndex * SUDOKU.size + digitOffset
    const columnConstraint = SUDOKU.cellCount * 2 + columnIndex * SUDOKU.size + digitOffset
    const boxConstraint = SUDOKU.cellCount * 3 + boxIndex * SUDOKU.size + digitOffset

    return [cellConstraint, rowConstraint, columnConstraint, boxConstraint]
  }
}