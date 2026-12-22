import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class LockedCandidatesStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    return this.findPointing(board) ?? this.findClaiming(board)
  }

  private findPointing(board: LogicalBoard): LogicalStep | null {
    for (let boxIndex = 0; boxIndex < SUDOKU.size; boxIndex += 1) {
      const box = this.topology.getBoxCells(boxIndex)
      for (const digit of SUDOKU.digits) {
        const cells = this.getCandidateCells(board, box, digit)
        const rowStep = this.findPointingLine(board, cells, digit, box, true)
        if (rowStep !== null) return rowStep
        const columnStep = this.findPointingLine(board, cells, digit, box, false)
        if (columnStep !== null) return columnStep
      }
    }
    return null
  }

  private findPointingLine(
    board: LogicalBoard,
    cells: readonly number[],
    digit: number,
    box: readonly number[],
    byRow: boolean,
  ): LogicalStep | null {
    if (cells.length < 2) return null
    const lineIndex = byRow
      ? this.topology.getRowIndex(cells[0])
      : this.topology.getColumnIndex(cells[0])
    const allOnLine = cells.every((cellIndex) =>
      (byRow ? this.topology.getRowIndex(cellIndex) : this.topology.getColumnIndex(cellIndex)) === lineIndex,
    )
    if (!allOnLine) return null
    const line = byRow
      ? this.topology.getRowCells(lineIndex)
      : this.topology.getColumnCells(lineIndex)
    const eliminations = this.collectEliminations(board, line, digit, new Set(box))
    return this.createStep(cells, eliminations)
  }

  private findClaiming(board: LogicalBoard): LogicalStep | null {
    for (const line of [...Array.from({ length: SUDOKU.size }, (_, index) => this.topology.getRowCells(index)), ...Array.from({ length: SUDOKU.size }, (_, index) => this.topology.getColumnCells(index))]) {
      for (const digit of SUDOKU.digits) {
        const cells = this.getCandidateCells(board, line, digit)
        if (cells.length < 2) continue
        const boxIndex = this.topology.getBoxIndex(cells[0])
        if (!cells.every((cellIndex) => this.topology.getBoxIndex(cellIndex) === boxIndex)) continue
        const eliminations = this.collectEliminations(
          board,
          this.topology.getBoxCells(boxIndex),
          digit,
          new Set(line),
        )
        const step = this.createStep(cells, eliminations)
        if (step !== null) return step
      }
    }
    return null
  }

  private getCandidateCells(board: LogicalBoard, cells: readonly number[], digit: number): number[] {
    return cells.filter(
      (cellIndex) => board.isEmpty(cellIndex) && board.getCandidates(cellIndex).has(digit),
    )
  }

  private collectEliminations(
    board: LogicalBoard,
    cells: readonly number[],
    digit: number,
    excluded: ReadonlySet<number>,
  ): CandidateChange[] {
    return cells
      .filter((cellIndex) => !excluded.has(cellIndex) && board.getCandidates(cellIndex).has(digit))
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private createStep(
    premises: readonly number[],
    eliminations: readonly CandidateChange[],
  ): LogicalStep | null {
    if (eliminations.length === 0) return null
    return {
      techniqueId: TECHNIQUE_IDS.blockElimination,
      difficulty: 'easy',
      premiseCells: premises,
      eliminations,
      placement: null,
    }
  }
}