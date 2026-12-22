import type { Difficulty } from '../../constants'
import type { TechniqueId } from '@sudokufun/core/logic'
import type { CandidateChange } from '@sudokufun/core/logic'

export interface HintCellDetail {
  readonly cellIndex: number
  readonly coordinate: string
  readonly value: number
  readonly candidates: readonly number[]
}

export interface HintConclusionDetail {
  readonly cellIndex: number
  readonly coordinate: string
  readonly action: 'eliminate' | 'place' | 'correct'
  readonly digits: readonly number[]
  readonly valueBefore: number
  readonly valueAfter: number
  readonly candidatesBefore: readonly number[]
  readonly candidatesAfter: readonly number[]
}

export interface HintUnitDetail {
  readonly label: string
  readonly cellIndexes: readonly number[]
}

export interface HintStrategyInsight {
  readonly summary: string
  readonly rule: string
  readonly lessonNumber: number | null
  readonly difficulty: Difficulty | null
  readonly uniquenessDependent: boolean
  readonly evidence: readonly string[]
}

export interface HintLearningDetails {
  readonly premises: readonly HintCellDetail[]
  readonly conclusions: readonly HintConclusionDetail[]
  readonly units: readonly HintUnitDetail[]
  readonly strategy: HintStrategyInsight
}

export interface HintProposal {
  readonly techniqueId: TechniqueId | null
  readonly technique: string
  readonly pivotCell: number | null
  readonly premiseCells: readonly number[]
  readonly eliminations: readonly CandidateChange[]
  readonly placement: CandidateChange | null
  readonly explanation: string
  readonly details: HintLearningDetails
}