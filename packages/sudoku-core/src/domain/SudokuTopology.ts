import { SUDOKU } from '../constants'

const ROW_INDEXES = Uint8Array.from(
  { length: SUDOKU.cellCount },
  (_, cellIndex) => Math.floor(cellIndex / SUDOKU.size),
)

const COLUMN_INDEXES = Uint8Array.from(
  { length: SUDOKU.cellCount },
  (_, cellIndex) => cellIndex % SUDOKU.size,
)

const BOX_INDEXES = Uint8Array.from(
  { length: SUDOKU.cellCount },
  (_, cellIndex) =>
    Math.floor(ROW_INDEXES[cellIndex] / SUDOKU.boxSize) * SUDOKU.boxSize +
    Math.floor(COLUMN_INDEXES[cellIndex] / SUDOKU.boxSize),
)

const ROW_CELLS: readonly (readonly number[])[] = Object.freeze(Array.from(
  { length: SUDOKU.size },
  (_, rowIndex) => Object.freeze(Array.from(
    { length: SUDOKU.size },
    (_unused, columnIndex) => rowIndex * SUDOKU.size + columnIndex,
  )),
))

const COLUMN_CELLS: readonly (readonly number[])[] = Object.freeze(Array.from(
  { length: SUDOKU.size },
  (_, columnIndex) => Object.freeze(Array.from(
    { length: SUDOKU.size },
    (_unused, rowIndex) => rowIndex * SUDOKU.size + columnIndex,
  )),
))

const BOX_CELLS: readonly (readonly number[])[] = Object.freeze(Array.from(
  { length: SUDOKU.size },
  (_, boxIndex) => {
    const boxRow = Math.floor(boxIndex / SUDOKU.boxSize) * SUDOKU.boxSize
    const boxColumn = (boxIndex % SUDOKU.boxSize) * SUDOKU.boxSize
    const cells: number[] = []
    for (let rowOffset = 0; rowOffset < SUDOKU.boxSize; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < SUDOKU.boxSize; columnOffset += 1) {
        cells.push((boxRow + rowOffset) * SUDOKU.size + boxColumn + columnOffset)
      }
    }
    return Object.freeze(cells)
  },
))

const HOUSES: readonly (readonly number[])[] = Object.freeze([
  ...ROW_CELLS,
  ...COLUMN_CELLS,
  ...BOX_CELLS,
])

const PEERS: readonly (readonly number[])[] = Object.freeze(Array.from(
  { length: SUDOKU.cellCount },
  (_, cellIndex) => {
    const peers = new Set<number>([
      ...ROW_CELLS[ROW_INDEXES[cellIndex]],
      ...COLUMN_CELLS[COLUMN_INDEXES[cellIndex]],
      ...BOX_CELLS[BOX_INDEXES[cellIndex]],
    ])
    peers.delete(cellIndex)
    return Object.freeze([...peers].sort((first, second) => first - second))
  },
))

export class SudokuTopology {
  public getRowIndex(cellIndex: number): number {
    return ROW_INDEXES[cellIndex]
  }

  public getColumnIndex(cellIndex: number): number {
    return COLUMN_INDEXES[cellIndex]
  }

  public getBoxIndex(cellIndex: number): number {
    return BOX_INDEXES[cellIndex]
  }

  public getPeers(cellIndex: number): readonly number[] {
    return PEERS[cellIndex]
  }

  public getHouses(): readonly (readonly number[])[] {
    return HOUSES
  }

  public getRowCells(rowIndex: number): readonly number[] {
    return ROW_CELLS[rowIndex]
  }

  public getColumnCells(columnIndex: number): readonly number[] {
    return COLUMN_CELLS[columnIndex]
  }

  public getBoxCells(boxIndex: number): readonly number[] {
    return BOX_CELLS[boxIndex]
  }
}