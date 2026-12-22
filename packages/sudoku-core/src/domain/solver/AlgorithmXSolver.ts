import { EXACT_COVER, SUDOKU } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { ExactCoverMatrix } from './ExactCoverMatrix'
import type { SolutionResult } from './SolutionResult'

interface SelectionChange {
  readonly constraints: readonly {
    readonly constraint: number
    readonly candidateCount: number
  }[]
  readonly rows: readonly number[]
}

export class AlgorithmXSolver {
  private readonly matrix = new ExactCoverMatrix()
  private readonly activeConstraints = new Uint8Array(EXACT_COVER.constraintCount)
  private readonly activeRows = new Uint8Array(EXACT_COVER.candidateCount)
  private readonly candidateCounts = new Uint8Array(EXACT_COVER.constraintCount)
  private activeConstraintCount = 0
  private selectedRows: number[] = []
  private solutions: number[][] = []

  public solve(grid: SudokuGrid): SolutionResult {
    if (grid.hasConflicts()) {
      return { status: 'none', solution: null, solutionCount: 0 }
    }

    this.solutions = []
    this.resetSearchState()
    if (!this.selectGivens(grid)) {
      return { status: 'none', solution: null, solutionCount: 0 }
    }

    this.search()
    return this.createResult()
  }

  private selectGivens(grid: SudokuGrid): boolean {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const digit = grid.getValue(cellIndex)
      if (digit === SUDOKU.emptyCell) continue

      const candidateRow = this.matrix.toCandidateRow(cellIndex, digit)
      if (!this.canSelectRow(candidateRow)) return false
      this.selectedRows.push(candidateRow)
      this.selectRow(candidateRow)
    }
    return true
  }

  private search(): void {
    if (this.solutions.length >= EXACT_COVER.multipleSolutionLimit) return

    if (this.activeConstraintCount === 0) {
      this.solutions.push([...this.selectedRows])
      return
    }

    const constraint = this.getSmallestConstraint()
    if (constraint < 0 || this.candidateCounts[constraint] === 0) return
    for (const candidateRow of this.matrix.constraintRows[constraint]) {
      if (this.activeRows[candidateRow] === 0) continue
      this.selectedRows.push(candidateRow)
      const change = this.selectRow(candidateRow)
      this.search()
      this.restore(change)
      this.selectedRows.pop()
      if (this.solutions.length >= EXACT_COVER.multipleSolutionLimit) return
    }
  }

  private getSmallestConstraint(): number {
    let bestConstraint = -1
    let bestCount = SUDOKU.size + 1
    for (let constraint = 0; constraint < EXACT_COVER.constraintCount; constraint += 1) {
      if (this.activeConstraints[constraint] === 0) continue
      const count = this.candidateCounts[constraint]
      if (count < bestCount) {
        bestConstraint = constraint
        bestCount = count
      }
      if (bestCount === 0) break
    }
    return bestConstraint
  }

  private selectRow(candidateRow: number): SelectionChange {
    const constraints = this.matrix.rowConstraints[candidateRow].map((constraint) => ({
      constraint,
      candidateCount: this.candidateCounts[constraint],
    }))
    for (const constraint of this.matrix.rowConstraints[candidateRow]) {
      this.activeConstraints[constraint] = 0
      this.activeConstraintCount -= 1
    }
    const rows: number[] = []
    for (const constraint of this.matrix.rowConstraints[candidateRow]) {
      for (const conflictingRow of this.matrix.constraintRows[constraint]) {
        if (this.activeRows[conflictingRow] === 0) continue
        this.activeRows[conflictingRow] = 0
        rows.push(conflictingRow)
        for (const affectedConstraint of this.matrix.rowConstraints[conflictingRow]) {
          if (this.activeConstraints[affectedConstraint] === 1) {
            this.candidateCounts[affectedConstraint] -= 1
          }
        }
      }
    }
    return { constraints, rows }
  }

  private restore(change: SelectionChange): void {
    for (let index = change.rows.length - 1; index >= 0; index -= 1) {
      const candidateRow = change.rows[index]
      this.activeRows[candidateRow] = 1
      for (const constraint of this.matrix.rowConstraints[candidateRow]) {
        if (this.activeConstraints[constraint] === 1) {
          this.candidateCounts[constraint] += 1
        }
      }
    }
    for (let index = change.constraints.length - 1; index >= 0; index -= 1) {
      const item = change.constraints[index]
      this.activeConstraints[item.constraint] = 1
      this.candidateCounts[item.constraint] = item.candidateCount
      this.activeConstraintCount += 1
    }
  }

  private canSelectRow(candidateRow: number): boolean {
    return this.activeRows[candidateRow] === 1 &&
      this.matrix.rowConstraints[candidateRow].every(
        (constraint) => this.activeConstraints[constraint] === 1,
      )
  }

  private resetSearchState(): void {
    this.activeConstraints.fill(1)
    this.activeRows.fill(1)
    for (let constraint = 0; constraint < EXACT_COVER.constraintCount; constraint += 1) {
      this.candidateCounts[constraint] = this.matrix.constraintRows[constraint].length
    }
    this.activeConstraintCount = EXACT_COVER.constraintCount
    this.selectedRows = []
  }

  private createResult(): SolutionResult {
    if (this.solutions.length === 0) {
      return { status: 'none', solution: null, solutionCount: 0 }
    }

    const solution = this.createGrid(this.solutions[0])
    if (this.solutions.length === 1) {
      return { status: 'unique', solution, solutionCount: 1 }
    }

    return {
      status: 'multiple',
      solution,
      solutionCount: EXACT_COVER.multipleSolutionLimit,
    }
  }

  private createGrid(selectedRows: readonly number[]): SudokuGrid {
    const values = Array<number>(SUDOKU.cellCount).fill(SUDOKU.emptyCell)
    for (const candidateRow of selectedRows) {
      const assignment = this.matrix.fromCandidateRow(candidateRow)
      values[assignment.cellIndex] = assignment.digit
    }
    return new SudokuGrid(values)
  }
}