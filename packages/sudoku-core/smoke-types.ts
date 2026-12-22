import { SudokuGrid } from '@sudokufun/core'
import { SymmetricPuzzleGenerator } from '@sudokufun/core/generator'
import { SemanticHintService } from '@sudokufun/core/hints'
import { LogicalSolver, type TechniqueId } from '@sudokufun/core/logic'
import { AlgorithmXSolver, type SolutionStatus } from '@sudokufun/core/solver'

const grid = SudokuGrid.fromString(
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
)
export const status: SolutionStatus = new AlgorithmXSolver().solve(grid).status
export const solved: boolean = new LogicalSolver().solve(grid).solved
export const technique: TechniqueId | undefined = new SemanticHintService().getNextHint(grid)?.techniqueId
export const puzzle = new SymmetricPuzzleGenerator().generateForSeed('easy', 42n)
// @ts-expect-error Fails when the packed declarations do not resolve and everything becomes `any`.
export const notANumber: number = status
