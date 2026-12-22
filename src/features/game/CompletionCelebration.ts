import { SUDOKU } from '../../constants'

export const COMPLETION_VARIANTS = [
  'confetti',
  'ripple',
  'box-cascade',
  'chain-reaction',
] as const

export type CompletionVariant = (typeof COMPLETION_VARIANTS)[number]

export interface ChainPath {
  readonly digit: number
  readonly cellIndices: readonly number[]
}

export interface ChainPlan {
  readonly primary: ChainPath
  readonly mutated: ChainPath
  readonly partner: ChainPath
  readonly fusion: ChainPath
}

export interface CompletionSelection {
  readonly variant: CompletionVariant
  readonly chain: ChainPlan | null
}

const PARTNER_PATH_START = 7
const FUSION_PATH_END = 14

export function createCompletionSelection(
  values: readonly number[],
  previous: CompletionVariant | null,
  random: () => number = Math.random,
): CompletionSelection {
  const variant = selectCompletionVariant(previous, random)
  return {
    variant,
    chain: variant === 'chain-reaction' ? createChainPlan(values, random) : null,
  }
}

export function selectCompletionVariant(
  previous: CompletionVariant | null,
  random: () => number = Math.random,
): CompletionVariant {
  const available = previous === null
    ? COMPLETION_VARIANTS
    : COMPLETION_VARIANTS.filter((variant) => variant !== previous)
  return available[randomIndex(available.length, random)]
}

function createChainPlan(values: readonly number[], random: () => number): ChainPlan {
  const centerCell = Math.floor(SUDOKU.cellCount / 2)
  const shuffledCells = Array.from(
    { length: SUDOKU.cellCount },
    (_, cellIndex) => cellIndex,
  ).filter((cellIndex) => cellIndex !== centerCell)
  shuffle(shuffledCells, random)

  const primaryCells = shuffledCells.slice(0, 5)
  const mutatedDigit = values[primaryCells.at(-1)!]
  const partnerDigit = values[shuffledCells[PARTNER_PATH_START]]
  return {
    primary: {
      digit: values[primaryCells[0]],
      cellIndices: primaryCells,
    },
    mutated: {
      digit: mutatedDigit,
      cellIndices: [primaryCells.at(-1)!, ...shuffledCells.slice(5, PARTNER_PATH_START), centerCell],
    },
    partner: {
      digit: partnerDigit,
      cellIndices: [...shuffledCells.slice(PARTNER_PATH_START, 10), centerCell],
    },
    fusion: {
      digit: combineDigits(mutatedDigit, partnerDigit),
      cellIndices: [centerCell, ...shuffledCells.slice(10, FUSION_PATH_END)],
    },
  }
}

function combineDigits(first: number, second: number): number {
  let result = ((first + second - 1) % SUDOKU.size) + 1
  while (result === first || result === second) result = (result % SUDOKU.size) + 1
  return result
}

function shuffle(values: number[], random: () => number): void {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1, random)
    ;[values[index], values[swapIndex]] = [values[swapIndex], values[index]]
  }
}

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)))
}