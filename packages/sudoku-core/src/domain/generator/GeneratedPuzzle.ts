import type { Difficulty } from '../../constants'
import type { SudokuGrid } from '../SudokuGrid'
import type { TechniqueId } from '../logic/TechniqueRegistry'

export interface GeneratedPuzzle {
  readonly givens: SudokuGrid
  readonly solution: SudokuGrid
  readonly difficulty: Difficulty
  readonly effortScore: number
  readonly hardestTechniqueId: TechniqueId
  readonly maximumChainDepth: number
  readonly techniqueHistogram: Readonly<Partial<Record<TechniqueId, number>>>
  readonly seed: bigint
}