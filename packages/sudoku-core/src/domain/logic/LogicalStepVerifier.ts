import { SUDOKU } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { LogicalBoard } from './LogicalBoard'
import type { CandidateChange, LogicalStep } from './LogicalStep'

export class LogicalStepVerifier {
  public verifyTrace(
    givens: SudokuGrid,
    solution: SudokuGrid,
    steps: readonly LogicalStep[],
  ): SudokuGrid {
    const board = new LogicalBoard(givens)
    steps.forEach((step, stepIndex) => {
      this.verifyStep(board, solution, step, stepIndex)
      board.apply(step)
      if (board.hasContradiction()) {
        throw new Error(`Logical step ${stepIndex + 1} (${step.techniqueId}) creates a contradiction.`)
      }
    })
    const result = board.toGrid()
    if (board.isSolved() && result.toString() !== solution.toString()) {
      throw new Error('Logical trace completes with a grid other than the certified solution.')
    }
    return result
  }

  public verifyStep(
    board: LogicalBoard,
    solution: SudokuGrid,
    step: LogicalStep,
    stepIndex = 0,
  ): void {
    this.verifyCells(step.premiseCells, step, stepIndex)
    const conclusions = new Set<string>()
    step.eliminations.forEach((elimination) => {
      this.verifyCandidateExists(board, elimination, step, stepIndex)
      if (solution.getValue(elimination.cellIndex) === elimination.digit) {
        throw new Error(this.message(
          step,
          stepIndex,
          `eliminates the certified solution candidate ${this.formatCandidate(elimination)}`,
        ))
      }
      this.verifyUniqueConclusion(conclusions, elimination, step, stepIndex)
    })
    if (step.placement !== null) {
      this.verifyCandidateExists(board, step.placement, step, stepIndex)
      if (solution.getValue(step.placement.cellIndex) !== step.placement.digit) {
        throw new Error(this.message(
          step,
          stepIndex,
          `places ${this.formatCandidate(step.placement)}, which differs from the certified solution`,
        ))
      }
      this.verifyUniqueConclusion(conclusions, step.placement, step, stepIndex)
    }
  }

  private verifyCells(cells: readonly number[], step: LogicalStep, stepIndex: number): void {
    if (cells.some((cellIndex) => !Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= SUDOKU.cellCount)) {
      throw new Error(this.message(step, stepIndex, 'references an invalid premise cell'))
    }
  }

  private verifyCandidateExists(
    board: LogicalBoard,
    change: CandidateChange,
    step: LogicalStep,
    stepIndex: number,
  ): void {
    if (
      !Number.isInteger(change.cellIndex) ||
      change.cellIndex < 0 ||
      change.cellIndex >= SUDOKU.cellCount ||
      !SUDOKU.digits.includes(change.digit as (typeof SUDOKU.digits)[number])
    ) {
      throw new Error(this.message(step, stepIndex, 'contains an invalid candidate conclusion'))
    }
    if (!board.isEmpty(change.cellIndex) || !board.getCandidates(change.cellIndex).has(change.digit)) {
      throw new Error(this.message(step, stepIndex, 'concludes a candidate that is not currently available'))
    }
  }

  private verifyUniqueConclusion(
    conclusions: Set<string>,
    change: CandidateChange,
    step: LogicalStep,
    stepIndex: number,
  ): void {
    const key = `${change.cellIndex}:${change.digit}`
    if (conclusions.has(key)) {
      throw new Error(this.message(step, stepIndex, 'contains a duplicate conclusion'))
    }
    conclusions.add(key)
  }

  private message(step: LogicalStep, stepIndex: number, detail: string): string {
    return `Logical step ${stepIndex + 1} (${step.techniqueId}) ${detail}.`
  }

  private formatCandidate(change: CandidateChange): string {
    const row = Math.floor(change.cellIndex / SUDOKU.size) + 1
    const column = (change.cellIndex % SUDOKU.size) + 1
    return `R${row}C${column}=${change.digit}`
  }
}
