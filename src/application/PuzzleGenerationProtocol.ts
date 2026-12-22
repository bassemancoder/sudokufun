import type { Difficulty } from '../constants'
import type { GeneratedPuzzle } from '@sudokufun/core/generator'
import { SudokuGrid } from '@sudokufun/core/model'
import type { TechniqueId } from '@sudokufun/core/logic'

export interface GeneratedPuzzleData {
  readonly givens: string
  readonly solution: string
  readonly difficulty: Difficulty
  readonly effortScore: number
  readonly hardestTechniqueId: TechniqueId
  readonly maximumChainDepth: number
  readonly techniqueHistogram: Readonly<Partial<Record<TechniqueId, number>>>
  readonly seed: string
}

export interface PuzzleGenerationWorkerRequest {
  readonly requestId: number
  readonly difficulty: Difficulty
  readonly startingSeed: string
  readonly count: number
}

export interface PuzzleGenerationWorkerResponse {
  readonly requestId: number
  readonly attempted: number
  readonly puzzles: readonly GeneratedPuzzleData[]
  readonly error?: string
}

export function serializeGeneratedPuzzle(puzzle: GeneratedPuzzle): GeneratedPuzzleData {
  return {
    givens: puzzle.givens.toString(),
    solution: puzzle.solution.toString(),
    difficulty: puzzle.difficulty,
    effortScore: puzzle.effortScore,
    hardestTechniqueId: puzzle.hardestTechniqueId,
    maximumChainDepth: puzzle.maximumChainDepth,
    techniqueHistogram: puzzle.techniqueHistogram,
    seed: puzzle.seed.toString(),
  }
}

export function deserializeGeneratedPuzzle(data: GeneratedPuzzleData): GeneratedPuzzle {
  return {
    givens: SudokuGrid.fromString(data.givens),
    solution: SudokuGrid.fromString(data.solution),
    difficulty: data.difficulty,
    effortScore: data.effortScore,
    hardestTechniqueId: data.hardestTechniqueId,
    maximumChainDepth: data.maximumChainDepth,
    techniqueHistogram: data.techniqueHistogram,
    seed: BigInt(data.seed),
  }
}