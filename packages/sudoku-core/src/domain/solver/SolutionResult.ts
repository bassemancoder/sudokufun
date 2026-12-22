import type { SudokuGrid } from '../SudokuGrid'

export type SolutionStatus = 'none' | 'unique' | 'multiple'

export interface SolutionResult {
  readonly status: SolutionStatus
  readonly solution: SudokuGrid | null
  readonly solutionCount: number
}