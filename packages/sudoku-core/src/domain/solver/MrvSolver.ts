import { EXACT_COVER, SUDOKU } from '../../constants'
import { CandidateCalculator } from '../CandidateCalculator'
import { SudokuGrid } from '../SudokuGrid'
import type { SolutionResult } from './SolutionResult'

export class MrvSolver {
  private solutions: SudokuGrid[] = []
  private readonly candidates: CandidateCalculator

  public constructor(candidates = new CandidateCalculator()) {
    this.candidates = candidates
  }

  public solve(grid: SudokuGrid): SolutionResult {
    if (grid.hasConflicts()) {
      return { status: 'none', solution: null, solutionCount: 0 }
    }

    this.solutions = []
    this.search([...grid.getValues()])

    if (this.solutions.length === 0) {
      return { status: 'none', solution: null, solutionCount: 0 }
    }
    if (this.solutions.length === 1) {
      return { status: 'unique', solution: this.solutions[0], solutionCount: 1 }
    }
    return {
      status: 'multiple',
      solution: this.solutions[0],
      solutionCount: EXACT_COVER.multipleSolutionLimit,
    }
  }

  private search(values: number[]): void {
    if (this.solutions.length >= EXACT_COVER.multipleSolutionLimit) {
      return
    }

    const grid = new SudokuGrid(values)
    if (grid.isComplete()) {
      this.solutions.push(grid)
      return
    }

    const nextCell = this.findMostConstrainedCell(grid)
    if (nextCell === null || nextCell.candidates.size === 0) {
      return
    }

    for (const digit of nextCell.candidates) {
      const nextValues = [...values]
      nextValues[nextCell.cellIndex] = digit
      this.search(nextValues)
      if (this.solutions.length >= EXACT_COVER.multipleSolutionLimit) {
        return
      }
    }
  }

  private findMostConstrainedCell(
    grid: SudokuGrid,
  ): { cellIndex: number; candidates: ReadonlySet<number> } | null {
    let best: { cellIndex: number; candidates: ReadonlySet<number> } | null = null

    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (grid.getValue(cellIndex) !== SUDOKU.emptyCell) {
        continue
      }
      const candidates = this.candidates.getCandidates(grid, cellIndex)
      if (best === null || candidates.size < best.candidates.size) {
        best = { cellIndex, candidates }
      }
    }

    return best
  }
}