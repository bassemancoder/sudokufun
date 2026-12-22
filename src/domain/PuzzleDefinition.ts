import { DIFFICULTY_PREFIX, type Difficulty } from '../constants'
import { SudokuGrid } from '@sudokufun/core/model'
import type { TechniqueId } from '@sudokufun/core/logic'

export interface PuzzleMetadata {
  readonly difficulty: Difficulty
  readonly index?: number
  readonly effortScore: number
  readonly hardestTechniqueId: TechniqueId
  readonly featuredTechniqueId?: TechniqueId
  readonly maximumChainDepth: number
  readonly techniqueHistogram: Readonly<Partial<Record<TechniqueId, number>>>
  readonly techniqueVersion: number
}

export class PuzzleDefinition {
  public readonly code: string
  public readonly givens: SudokuGrid
  public readonly solution: SudokuGrid
  public readonly metadata: PuzzleMetadata

  public constructor(
    givens: SudokuGrid,
    solution: SudokuGrid,
    metadata: PuzzleMetadata,
    code?: string,
  ) {
    if (givens.hasConflicts()) {
      throw new Error('Puzzle givens cannot contain conflicts.')
    }
    if (!solution.isComplete() || solution.hasConflicts()) {
      throw new Error('A puzzle solution must be complete and valid.')
    }

    givens.getValues().forEach((given, cellIndex) => {
      if (given !== 0 && given !== solution.getValue(cellIndex)) {
        throw new Error('Every given must agree with the puzzle solution.')
      }
    })

    this.givens = givens
    this.solution = solution
    this.metadata = metadata
    if (code === undefined && metadata.index === undefined) {
      throw new Error('A puzzle needs an explicit code or catalog index.')
    }
    this.code = code ?? `${DIFFICULTY_PREFIX[metadata.difficulty]}-${String(metadata.index).padStart(5, '0')}`
  }
}