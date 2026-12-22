import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class EmptyRectangleStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      for (let boxIndex = 0; boxIndex < SUDOKU.size; boxIndex += 1) {
        const boxCandidates = this.topology.getBoxCells(boxIndex)
          .filter((cell) => board.getCandidates(cell).has(digit))
        if (boxCandidates.length < 2) continue
        for (const row of new Set(boxCandidates.map((cell) => this.topology.getRowIndex(cell)))) {
          for (const column of new Set(boxCandidates.map((cell) => this.topology.getColumnIndex(cell)))) {
            if (!boxCandidates.every((cell) =>
              this.topology.getRowIndex(cell) === row ||
              this.topology.getColumnIndex(cell) === column,
            )) continue
            const step = this.findConjugateElimination(board, digit, boxIndex, row, column)
            if (step !== null) return step
          }
        }
      }
    }
    return null
  }

  private findConjugateElimination(
    board: LogicalBoard,
    digit: number,
    boxIndex: number,
    erRow: number,
    erColumn: number,
  ): LogicalStep | null {
    const boxCells = this.topology.getBoxCells(boxIndex)
    const hasColumnArm = boxCells.some((cell) =>
      this.topology.getRowIndex(cell) !== erRow &&
      this.topology.getColumnIndex(cell) === erColumn &&
      board.getCandidates(cell).has(digit),
    )
    const rowPair = this.topology.getRowCells(erRow)
      .filter((cell) => this.topology.getBoxIndex(cell) !== boxIndex && board.getCandidates(cell).has(digit))
    if (hasColumnArm && rowPair.length === 1) {
      const outside = rowPair[0]
      const conjugateColumn = this.topology.getColumnCells(this.topology.getColumnIndex(outside))
        .filter((cell) => board.getCandidates(cell).has(digit))
      if (conjugateColumn.length === 2 && conjugateColumn.includes(outside)) {
        const other = conjugateColumn.find((cell) => cell !== outside)!
        const target = erRowOfCell(other, erColumn)
        if (
          this.topology.getBoxIndex(target) !== boxIndex &&
          board.getCandidates(target).has(digit)
        ) return this.createStep(digit, [outside, other], target)
      }
    }
    const hasRowArm = boxCells.some((cell) =>
      this.topology.getRowIndex(cell) === erRow &&
      this.topology.getColumnIndex(cell) !== erColumn &&
      board.getCandidates(cell).has(digit),
    )
    const columnPair = this.topology.getColumnCells(erColumn)
      .filter((cell) => this.topology.getBoxIndex(cell) !== boxIndex && board.getCandidates(cell).has(digit))
    if (hasRowArm && columnPair.length === 1) {
      const outside = columnPair[0]
      const conjugateRow = this.topology.getRowCells(this.topology.getRowIndex(outside))
        .filter((cell) => board.getCandidates(cell).has(digit))
      if (conjugateRow.length === 2 && conjugateRow.includes(outside)) {
        const other = conjugateRow.find((cell) => cell !== outside)!
        const target = erRow * SUDOKU.size + this.topology.getColumnIndex(other)
        if (
          this.topology.getBoxIndex(target) !== boxIndex &&
          board.getCandidates(target).has(digit)
        ) return this.createStep(digit, [outside, other], target)
      }
    }
    return null
  }

  private createStep(digit: number, pair: readonly number[], target: number): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.emptyRectangle,
      difficulty: 'expert',
      premiseCells: pair,
      eliminations: [{ cellIndex: target, digit }],
      placement: null,
    }
  }
}

function erRowOfCell(cellIndex: number, column: number): number {
  return Math.floor(cellIndex / SUDOKU.size) * SUDOKU.size + column
}