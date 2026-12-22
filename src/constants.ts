import { SUDOKU } from '@sudokufun/core/model'
import { EXACT_COVER } from '@sudokufun/core/solver'
import {
  DIFFICULTIES,
  DIFFICULTY_RANK,
  type Difficulty as CoreDifficulty,
} from '@sudokufun/core/logic'
import {
  GENERATION as CORE_GENERATION,
  PRNG,
} from '@sudokufun/core/generator'

export { DIFFICULTIES, DIFFICULTY_RANK, EXACT_COVER, PRNG, SUDOKU }
export type Difficulty = CoreDifficulty

export const CATALOG = {
  id: 'catalog-v1',
  retiredIds: ['catalog-v3', 'catalog-v2', 'development-v6'] as const,
  maximumPuzzlesPerDifficulty: 10_000,
  puzzlesPerPage: 500,
  puzzlesPerShard: 1_000,
  manifestPath: 'catalog/manifest.json',
  practiceIndexPath: 'catalog/practice-index.json',
} as const

export const DIFFICULTY_PREFIX: Readonly<Record<Difficulty, string>> = {
  entry: 'N',
  easy: 'E',
  medium: 'M',
  hard: 'H',
  expert: 'X',
  master: 'R',
  impossible: 'I',
}

export const DIFFICULTY_WEIGHT: Readonly<Record<Difficulty, number>> = {
  entry: 1,
  easy: 3,
  medium: 8,
  hard: 20,
  expert: 50,
  master: 120,
  impossible: 250,
}

export const TECHNIQUE_CATALOG_VERSION = 4

export const GENERATION = {
  ...CORE_GENERATION,
  maximumGenerationWorkers: 4,
  generationWorkerBatchSize: 8,
  targetCounts: {
    entry: 2000,
    easy: 2000,
    medium: 2000,
    hard: 2000,
    expert: 400,
    master: 300,
    impossible: 150,
  } satisfies Readonly<Record<Difficulty, number>>,
  catalogSeed: 202_608_230_001,
  seedIncrement: 1n,
  tierSeedStride: 1_000_000_000_000n,
} as const

export const STORAGE = {
  databaseName: 'sudoku-fun',
  schemaVersion: 4,
  attemptsStore: 'attempts',
  statisticsStore: 'statistics',
} as const

export const GENERATED = {
  codeVersion: 'G1',
  generatorVersion: 1,
  catalogId: 'generated-v1',
  databaseName: 'sudoku-fun-generated',
  schemaVersion: 1,
  puzzlesStore: 'puzzles',
  maximumWorkers: 4,
  workerBatchSize: 4,
} as const

export const UI = {
  timerIntervalMs: 1_000,
  codeIndexWidth: 5,
} as const

export const TIME = {
  millisecondsPerSecond: 1_000,
  secondsPerMinute: 60,
  minutesPerHour: 60,
} as const