import type { Difficulty } from '../../constants'
import type { TechniqueId } from './TechniqueRegistry'

export interface CandidateChange {
  readonly cellIndex: number
  readonly digit: number
}

export interface LogicalBranch {
  readonly assumption: CandidateChange & { readonly isTrue: boolean }
  readonly steps: readonly LogicalStep[]
  readonly contradiction: boolean
}

export interface LogicalStep {
  readonly techniqueId: TechniqueId
  readonly difficulty: Difficulty
  readonly premiseCells: readonly number[]
  readonly eliminations: readonly CandidateChange[]
  readonly placement: CandidateChange | null
  readonly chainDepth?: number
  readonly branches?: readonly LogicalBranch[]
}

export interface LogicalSolveResult {
  readonly solved: boolean
  readonly difficulty: Difficulty
  readonly effortScore: number
  readonly maximumChainDepth: number
  readonly steps: readonly LogicalStep[]
}