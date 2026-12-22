import { SudokuGrid } from '../SudokuGrid'
import { LogicalSolver } from '../logic/LogicalSolver'
import type { CandidateChange } from '../logic/LogicalStep'
import { toSemanticHint, type SemanticHint } from './SemanticHint'

export class SemanticHintService {
  private readonly solver: LogicalSolver

  public constructor(solver = new LogicalSolver()) {
    this.solver = solver
  }

  public getNextHint(
    grid: SudokuGrid,
    priorEliminations: readonly CandidateChange[] = [],
  ): SemanticHint | null {
    const step = this.solver.findNextStep(grid, priorEliminations)
    return step === null ? null : toSemanticHint(step)
  }
}