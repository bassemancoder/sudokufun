import type { CandidateChange } from '@sudokufun/core/logic'

export const CANDIDATE_COLORS = ['cobalt', 'green', 'yellow'] as const

export type CandidateColor = (typeof CANDIDATE_COLORS)[number]

export interface CandidateColorMark extends CandidateChange {
  readonly color: CandidateColor
}

export interface GameSnapshot {
  readonly values: readonly number[]
  readonly notes: readonly (readonly number[])[]
  readonly candidateEliminations?: readonly CandidateChange[]
  readonly candidateColorMarks?: readonly CandidateColorMark[]
}

export interface GameSessionState extends GameSnapshot {
  readonly candidateEliminations: readonly CandidateChange[]
  readonly candidateColorMarks: readonly CandidateColorMark[]
  readonly mistakes: number
  readonly hintsUsed: number
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly isComplete: boolean
}

export interface GameSessionPersistence extends GameSnapshot {
  readonly mistakes: number
  readonly hintsUsed: number
  readonly viewedHintKeys?: readonly string[]
  readonly undoStack: readonly GameSnapshot[]
  readonly redoStack: readonly GameSnapshot[]
}