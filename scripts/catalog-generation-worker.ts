import { parentPort } from 'node:worker_threads'
import type { Difficulty } from '../src/constants.js'
import { SudokuGrid } from '@sudokufun/core/model'
import type { GeneratedPuzzle, HarvestedPuzzle } from '@sudokufun/core/generator'
import type { TechniqueId } from '@sudokufun/core/logic'
import { createCatalogPuzzleGenerator } from '../src/domain/generator/createCatalogPuzzleGenerator.js'

export interface GeneratedPuzzleData {
  readonly givens: string
  readonly solution: string
  readonly difficulty: Difficulty
  readonly effortScore: number
  readonly hardestTechniqueId: TechniqueId
  readonly maximumChainDepth: number
  readonly techniqueHistogram: Readonly<Partial<Record<TechniqueId, number>>>
  readonly seed: string
  readonly orbitOrdinal: number
}

interface SingleGenerationBatchRequest {
  readonly mode: 'single'
  readonly difficulty: Difficulty
  readonly startingSeed: string
  readonly count: number
}

interface HarvestGenerationBatchRequest {
  readonly mode: 'harvest'
  readonly difficulties: readonly Difficulty[]
  readonly startingSeed: string
  readonly count: number
}

export interface CatalogPuzzleSourceData {
  readonly givens: string
  readonly solution: string
  readonly seed: string
  readonly orbitOrdinal: number
}

interface RerateBatchRequest {
  readonly mode: 'rerate'
  readonly puzzles: readonly CatalogPuzzleSourceData[]
}

interface TransformBatchRequest {
  readonly mode: 'transform'
  readonly source: CatalogPuzzleSourceData
  readonly startingVariant: number
  readonly count: number
}

export type GenerationBatchRequest =
  | SingleGenerationBatchRequest
  | HarvestGenerationBatchRequest
  | RerateBatchRequest
  | TransformBatchRequest

export interface GenerationBatchResponse {
  readonly puzzles: readonly GeneratedPuzzleData[]
  readonly error?: string
}

const generator = createCatalogPuzzleGenerator()

parentPort?.on('message', (request: GenerationBatchRequest) => {
  try {
    const puzzles: GeneratedPuzzleData[] = []
    if (request.mode === 'rerate') rerate(request, puzzles)
    else if (request.mode === 'transform') transform(request, puzzles)
    else generate(request, puzzles)
    parentPort?.postMessage({ puzzles } satisfies GenerationBatchResponse)
  } catch (error) {
    parentPort?.postMessage({
      puzzles: [],
      error: error instanceof Error ? error.message : 'Catalog worker failed.',
    } satisfies GenerationBatchResponse)
  }
})

function generate(
  request: SingleGenerationBatchRequest | HarvestGenerationBatchRequest,
  puzzles: GeneratedPuzzleData[],
): void {
  const startingSeed = BigInt(request.startingSeed)
  for (let offset = 0; offset < request.count; offset += 1) {
    const seed = startingSeed + BigInt(offset)
    if (request.mode === 'harvest') {
      puzzles.push(...generator.harvestForSeed(request.difficulties, seed).map(toData))
    } else {
      const generated = generator.generateForSeed(request.difficulty, seed)
      if (generated !== null) puzzles.push(toData(generated))
    }
  }
}

function rerate(request: RerateBatchRequest, puzzles: GeneratedPuzzleData[]): void {
  for (const puzzle of request.puzzles) {
    const rated = generator.rateCatalogPuzzle(
      toSource(puzzle),
      BigInt(puzzle.seed),
      puzzle.orbitOrdinal,
    )
    if (rated !== null) puzzles.push(toData(rated))
  }
}

function transform(request: TransformBatchRequest, puzzles: GeneratedPuzzleData[]): void {
  for (let offset = 0; offset < request.count; offset += 1) {
    const variantOrdinal = request.startingVariant + offset
    const transformed = generator.transformCatalogPuzzle(
      toSource(request.source),
      BigInt(request.source.seed),
      variantOrdinal,
    )
    if (transformed !== null) puzzles.push(toData(transformed))
  }
}

function toSource(data: CatalogPuzzleSourceData) {
  return {
    givens: SudokuGrid.fromString(data.givens),
    solution: SudokuGrid.fromString(data.solution),
  }
}

function toData(puzzle: GeneratedPuzzle | HarvestedPuzzle): GeneratedPuzzleData {
  return {
    givens: puzzle.givens.toString(),
    solution: puzzle.solution.toString(),
    difficulty: puzzle.difficulty,
    effortScore: puzzle.effortScore,
    hardestTechniqueId: puzzle.hardestTechniqueId,
    maximumChainDepth: puzzle.maximumChainDepth,
    techniqueHistogram: puzzle.techniqueHistogram,
    seed: puzzle.seed.toString(),
    orbitOrdinal: 'orbitOrdinal' in puzzle ? puzzle.orbitOrdinal : 0,
  }
}
