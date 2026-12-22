export const SUDOKU = {
  size: 9,
  boxSize: 3,
  cellCount: 81,
  houseCount: 27,
  emptyCell: 0,
  digits: [1, 2, 3, 4, 5, 6, 7, 8, 9] as const,
} as const

export const EXACT_COVER = {
  constraintCount: 324,
  candidateCount: 729,
  constraintsPerCandidate: 4,
  multipleSolutionLimit: 2,
} as const

export const DIFFICULTIES = [
  'entry',
  'easy',
  'medium',
  'hard',
  'expert',
  'master',
  'impossible',
] as const

export type Difficulty = (typeof DIFFICULTIES)[number]

export const DIFFICULTY_RANK: Readonly<Record<Difficulty, number>> = {
  entry: 0,
  easy: 1,
  medium: 2,
  hard: 3,
  expert: 4,
  master: 5,
  impossible: 6,
}

export const GENERATION = {
  maximumLogicalSteps: 10_000,
  maximumBranchSteps: 128,
  maximumBranchAssumptions: 24,
  impossibleMinimumEffortScore: 250,
  impossibleMinimumChainDepth: 8,
  maximumAttemptsPerPuzzle: 20_000,
  clueFloor: 17,
  maximumCluesByDifficulty: {
    entry: 46,
    easy: 40,
    medium: 36,
    hard: 32,
    expert: 30,
    master: 28,
    impossible: 26,
  } satisfies Readonly<Record<Difficulty, number>>,
} as const

export const PRNG = {
  mask64: (1n << 64n) - 1n,
  increment: 0x9e3779b97f4a7c15n,
  multiplier1: 0xbf58476d1ce4e5b9n,
  multiplier2: 0x94d049bb133111ebn,
  shift1: 30n,
  shift2: 27n,
  shift3: 31n,
} as const