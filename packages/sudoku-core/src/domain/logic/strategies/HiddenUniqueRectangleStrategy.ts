import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class HiddenUniqueRectangleStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.topology = topology
    this.combinations = combinations
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const indexes = Array.from({ length: SUDOKU.size }, (_, index) => index)
    for (const [firstRow, secondRow] of this.combinations.build(indexes, 2)) {
      for (const [firstColumn, secondColumn] of this.combinations.build(indexes, 2)) {
        const cells = [
          firstRow * SUDOKU.size + firstColumn,
          firstRow * SUDOKU.size + secondColumn,
          secondRow * SUDOKU.size + firstColumn,
          secondRow * SUDOKU.size + secondColumn,
        ]
        if (new Set(cells.map((cell) => this.topology.getBoxIndex(cell))).size !== 2) continue
        const step = this.findRectangle(board, cells)
        if (step !== null) return step
      }
    }
    return null
  }

  private findRectangle(board: LogicalBoard, cells: readonly number[]): LogicalStep | null {
    for (const floorCell of cells) {
      const pair = [...board.getCandidates(floorCell)]
      if (pair.length !== 2 || cells.some((cell) => !pair.every((digit) =>
        board.getCandidates(cell).has(digit),
      ))) continue
      const targetCell = this.oppositeCell(cells, floorCell)
      for (const strongDigit of pair) {
        const otherDigit = pair.find((digit) => digit !== strongDigit)!
        if (
          this.isRestrictedToRectangle(board, targetCell, cells, strongDigit, true) &&
          this.isRestrictedToRectangle(board, targetCell, cells, strongDigit, false) &&
          board.getCandidates(targetCell).has(otherDigit)
        ) {
          return {
            techniqueId: TECHNIQUE_IDS.hiddenUniqueRectangle,
            difficulty: 'hard',
            premiseCells: cells,
            eliminations: [{ cellIndex: targetCell, digit: otherDigit }],
            placement: null,
          }
        }
      }
    }
    return null
  }

  private oppositeCell(cells: readonly number[], cellIndex: number): number {
    const row = this.topology.getRowIndex(cellIndex)
    const column = this.topology.getColumnIndex(cellIndex)
    return cells.find((cell) =>
      this.topology.getRowIndex(cell) !== row &&
      this.topology.getColumnIndex(cell) !== column,
    )!
  }

  private isRestrictedToRectangle(
    board: LogicalBoard,
    targetCell: number,
    rectangle: readonly number[],
    digit: number,
    useRow: boolean,
  ): boolean {
    const house = useRow
      ? this.topology.getRowCells(this.topology.getRowIndex(targetCell))
      : this.topology.getColumnCells(this.topology.getColumnIndex(targetCell))
    return house.every((cell) =>
      rectangle.includes(cell) || !board.getCandidates(cell).has(digit),
    )
  }
}