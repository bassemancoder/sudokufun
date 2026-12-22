import type { GameSnapshot } from '../domain/game/GameSnapshot'

export interface SavedAttempt extends GameSnapshot {
  readonly id: string
  readonly catalogId: string
  readonly puzzleCode: string
  readonly mistakes: number
  readonly hintsUsed: number
  readonly completionRecorded?: boolean
  readonly viewedHintKeys?: readonly string[]
  readonly undoStack: readonly GameSnapshot[]
  readonly redoStack: readonly GameSnapshot[]
  readonly activeTimeMs: number
  readonly startedAt: number
  readonly lastPlayedAt: number
}

export interface CompletionResult {
  readonly activeTimeMs: number
  readonly mistakes: number
  readonly hintsUsed: number
  readonly completedAt: number
}

export interface PuzzleStatistics {
  readonly id: string
  readonly catalogId: string
  readonly puzzleCode: string
  readonly completionCount: number
  readonly bestActiveTimeMs: number
  readonly lowestMistakes: number
  readonly lowestHintsUsed: number
  readonly latestResult: CompletionResult
  readonly lastPlayedAt: number
}