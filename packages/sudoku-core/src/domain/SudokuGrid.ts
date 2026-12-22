import { SUDOKU } from '../constants'

export class SudokuGrid {
  private readonly cells: readonly number[]

  public constructor(cells: readonly number[]) {
    if (cells.length !== SUDOKU.cellCount) {
      throw new Error(`A Sudoku grid must contain ${SUDOKU.cellCount} cells.`)
    }

    if (cells.some((value) => !Number.isInteger(value) || value < 0 || value > SUDOKU.size)) {
      throw new Error(`Sudoku cells must be integers from ${SUDOKU.emptyCell} through ${SUDOKU.size}.`)
    }

    this.cells = Object.freeze([...cells])
  }

  public static fromString(value: string): SudokuGrid {
    if (!new RegExp(`^[0-${SUDOKU.size}]{${SUDOKU.cellCount}}$`).test(value)) {
      throw new Error(`A serialized Sudoku grid must contain ${SUDOKU.cellCount} digits.`)
    }

    return new SudokuGrid([...value].map(Number))
  }

  public static empty(): SudokuGrid {
    return new SudokuGrid(Array<number>(SUDOKU.cellCount).fill(SUDOKU.emptyCell))
  }

  public getValue(cellIndex: number): number {
    this.assertCellIndex(cellIndex)
    return this.cells[cellIndex]
  }

  public getValues(): readonly number[] {
    return this.cells
  }

  public isComplete(): boolean {
    return this.cells.every((value) => value !== SUDOKU.emptyCell)
  }

  public hasConflicts(): boolean {
    return this.getHouses().some((house) => this.hasDuplicateValues(house))
  }

  public toString(): string {
    return this.cells.join('')
  }

  private getHouses(): readonly number[][] {
    const houses: number[][] = []

    for (let index = 0; index < SUDOKU.size; index += 1) {
      houses.push(this.getRow(index), this.getColumn(index), this.getBox(index))
    }

    return houses
  }

  private getRow(rowIndex: number): number[] {
    const start = rowIndex * SUDOKU.size
    return this.cells.slice(start, start + SUDOKU.size)
  }

  private getColumn(columnIndex: number): number[] {
    return Array.from(
      { length: SUDOKU.size },
      (_, rowIndex) => this.cells[rowIndex * SUDOKU.size + columnIndex],
    )
  }

  private getBox(boxIndex: number): number[] {
    const boxRow = Math.floor(boxIndex / SUDOKU.boxSize) * SUDOKU.boxSize
    const boxColumn = (boxIndex % SUDOKU.boxSize) * SUDOKU.boxSize
    const values: number[] = []

    for (let rowOffset = 0; rowOffset < SUDOKU.boxSize; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < SUDOKU.boxSize; columnOffset += 1) {
        const cellIndex = (boxRow + rowOffset) * SUDOKU.size + boxColumn + columnOffset
        values.push(this.cells[cellIndex])
      }
    }

    return values
  }

  private hasDuplicateValues(values: readonly number[]): boolean {
    const populatedValues = values.filter((value) => value !== SUDOKU.emptyCell)
    return new Set(populatedValues).size !== populatedValues.length
  }

  private assertCellIndex(cellIndex: number): void {
    if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= SUDOKU.cellCount) {
      throw new Error(`Cell index must be between 0 and ${SUDOKU.cellCount - 1}.`)
    }
  }
}