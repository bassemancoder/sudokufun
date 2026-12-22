import type { ProgressRepository } from '../data/ProgressRepository'
import { DEFAULT_SETTINGS, type AppSettings } from '../data/SettingsRepository'
import type { SavedAttempt } from '../data/progressModels'
import { SUDOKU } from '../constants'
import { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { SudokuConflictDetector } from '@sudokufun/core/model'
import { SudokuGrid } from '@sudokufun/core/model'
import { GameSession } from '../domain/game/GameSession'
import type {
  CandidateColor,
  GameSessionPersistence,
  GameSessionState,
} from '../domain/game/GameSnapshot'
import {
  DiscoveryAnalyzer,
  type DiscoveryStrongLink,
} from '../domain/game/DiscoveryAnalyzer'
import { RemainingDigitCounter } from '../domain/game/RemainingDigitCounter'
import type { HintProposal } from '../domain/hint/HintProposal'
import { HintService } from '../domain/hint/HintService'
import { MistakeFeedback } from './MistakeFeedback'
import type { PreparedPracticeExercise } from './PracticePuzzlePreparation'

export interface PracticeExerciseViewModel {
  readonly techniqueId: PreparedPracticeExercise['techniqueId']
  readonly completed: boolean
}

interface GameSetup {
  readonly practice: PreparedPracticeExercise | null
  readonly initialState: GameSessionPersistence | undefined
  readonly shouldPersistAttempt: boolean
}

function createGameSetup(
  savedAttempt: SavedAttempt | undefined,
  practice: PreparedPracticeExercise | undefined,
): GameSetup {
  if (practice !== undefined) {
    return { practice, initialState: practice.initialState, shouldPersistAttempt: false }
  }
  return {
    practice: null,
    initialState: savedAttempt,
    shouldPersistAttempt: savedAttempt !== undefined,
  }
}

export interface GameViewModel extends GameSessionState {
  readonly givens: readonly number[]
  readonly selectedCell: number | null
  readonly selectedDigit: number | null
  readonly remainingByDigit: readonly number[]
  readonly notesMode: boolean
  readonly candidateColorMode: boolean
  readonly selectedCandidateColor: CandidateColor
  readonly showDoubles: boolean
  readonly showTriples: boolean
  readonly checkAnswers: boolean
  readonly completionCelebration: boolean
  readonly showRemainingDigitCounts: boolean
  readonly conflictCells: ReadonlySet<number>
  readonly wrongCells: ReadonlySet<number>
  readonly hint: HintProposal | null
  readonly hintRevealed: boolean
  readonly resetVersion: number
  readonly canClear: boolean
  readonly practice: PracticeExerciseViewModel | null
  readonly discovery: DiscoveryViewModel
}

export interface DiscoveryViewModel {
  readonly panelOpen: boolean
  readonly strongLinksVisible: boolean
  readonly inspectorActive: boolean
  readonly candidatesByCell: readonly (readonly number[])[]
  readonly strongLinks: readonly DiscoveryStrongLink[]
  readonly commonVisibilityCells: ReadonlySet<number>
  readonly inspectorCells: ReadonlySet<number>
  readonly candidateUnion: readonly number[]
}

export class GameController {
  public readonly puzzle: PuzzleDefinition
  private readonly catalogId: string
  private readonly progress: ProgressRepository
  private readonly session: GameSession
  private readonly remainingDigitCounter = new RemainingDigitCounter()
  private readonly hintService = new HintService()
  private readonly conflicts = new SudokuConflictDetector()
  private readonly discoveryAnalyzer = new DiscoveryAnalyzer()
  private readonly mistakeFeedback: Pick<MistakeFeedback, 'notify'>
  private readonly listeners = new Set<() => void>()
  private selectedCell: number | null = null
  private selectedDigit: number | null = null
  private clearTargetCell: number | null = null
  private notesMode = false
  private candidateColorMode = false
  private selectedCandidateColor: CandidateColor = 'cobalt'
  private showDoubles = false
  private showTriples = false
  private discoveryPanelOpen = false
  private strongLinksVisible = false
  private inspectorActive = false
  private readonly inspectorCells = new Set<number>()
  private checkAnswers = true
  private readonly settings: AppSettings
  private hint: HintProposal | null = null
  private hintRevealed = false
  private startedAt: number
  private elapsedActiveMs: number
  private activeSince: number | null
  private completionRecorded = false
  private completionRecording: Promise<void> | null = null
  private persistenceRevision = 0
  private resetVersion = 0
  private shouldPersistAttempt: boolean
  private readonly practice: PreparedPracticeExercise | null
  private practiceCompleted = false

  public constructor(
    puzzle: PuzzleDefinition,
    catalogId: string,
    progress: ProgressRepository,
    savedAttempt?: SavedAttempt,
    settings: AppSettings = DEFAULT_SETTINGS,
    mistakeFeedback: Pick<MistakeFeedback, 'notify'> = new MistakeFeedback(),
    practice?: PreparedPracticeExercise,
  ) {
    this.puzzle = puzzle
    this.catalogId = catalogId
    this.progress = progress
    this.settings = settings
    this.mistakeFeedback = mistakeFeedback
    const setup = createGameSetup(savedAttempt, practice)
    this.practice = setup.practice
    this.session = new GameSession(
      puzzle,
      undefined,
      undefined,
      setup.initialState,
    )
    const now = Date.now()
    this.startedAt = savedAttempt?.startedAt ?? now
    this.elapsedActiveMs = savedAttempt?.activeTimeMs ?? 0
    this.activeSince = this.session.getState().isComplete ? null : now
    this.shouldPersistAttempt = setup.shouldPersistAttempt
    this.completionRecorded = savedAttempt?.completionRecorded ?? false
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public getViewModel(): GameViewModel {
    const state = this.session.getState()
    const grid = new SudokuGrid(state.values)
    const wrongCells = new Set<number>()
    if (this.checkAnswers) {
      state.values.forEach((value, cellIndex) => {
        if (value !== 0 && value !== this.puzzle.solution.getValue(cellIndex)) {
          wrongCells.add(cellIndex)
        }
      })
    }
    const focusCells = this.inspectorActive && this.inspectorCells.size > 0
      ? [...this.inspectorCells]
      : this.selectedCell === null ? [] : [this.selectedCell]
    const discovery = this.discoveryAnalyzer.analyze(
      grid,
      state.candidateEliminations,
      this.selectedDigit,
      focusCells,
    )

    return {
      ...state,
      givens: this.puzzle.givens.getValues(),
      selectedCell: this.selectedCell,
      selectedDigit: this.selectedDigit,
      remainingByDigit: this.remainingDigitCounter.count(state.values, this.puzzle.solution),
      notesMode: this.notesMode,
      candidateColorMode: this.candidateColorMode,
      selectedCandidateColor: this.selectedCandidateColor,
      showDoubles: this.showDoubles,
      showTriples: this.showTriples,
      checkAnswers: this.checkAnswers,
      completionCelebration: this.settings.completionCelebration,
      showRemainingDigitCounts: this.settings.showRemainingDigitCounts,
      conflictCells: this.conflicts.getConflictCells(grid),
      wrongCells,
      hint: this.hint,
      hintRevealed: this.hintRevealed,
      resetVersion: this.resetVersion,
      canUndo: state.canUndo && !this.practiceCompleted,
      canClear: this.canClearCell(state),
      practice: this.practice === null ? null : {
        techniqueId: this.practice.techniqueId,
        completed: this.practiceCompleted,
      },
      discovery: {
        panelOpen: this.discoveryPanelOpen,
        strongLinksVisible: this.strongLinksVisible,
        inspectorActive: this.inspectorActive,
        candidatesByCell: discovery.candidatesByCell,
        strongLinks: this.strongLinksVisible ? discovery.strongLinks : [],
        commonVisibilityCells: this.inspectorActive
          ? discovery.commonVisibilityCells
          : new Set(),
        inspectorCells: new Set(this.inspectorCells),
        candidateUnion: this.inspectorActive ? discovery.candidateUnion : [],
      },
    }
  }

  public selectCell(cellIndex: number): void {
    if (this.handleCandidateColorCellClick(cellIndex)) return
    if (this.inspectorActive) {
      if (this.session.getState().values[cellIndex] !== 0) return
      if (this.inspectorCells.has(cellIndex)) this.inspectorCells.delete(cellIndex)
      else this.inspectorCells.add(cellIndex)
      this.selectedCell = null
      this.clearTargetCell = null
      this.emit()
      return
    }
    if (this.selectedCell === cellIndex) {
      this.clearSelection()
      return
    }
    this.selectedCell = cellIndex
    this.clearTargetCell = this.puzzle.givens.getValue(cellIndex) === 0 ? cellIndex : null
    const value = this.session.getState().values[cellIndex]
    if (this.shouldToggleSelectedNote(cellIndex, value)) {
      this.selectedCell = null
      this.session.toggleNote(cellIndex, this.selectedDigit!)
      this.afterMutation()
      return
    }
    if (this.shouldPlaceSelectedDigit(cellIndex, value)) {
      this.selectedCell = null
      if (value !== this.selectedDigit) {
        this.setPlayerValue(cellIndex, this.selectedDigit!)
        this.afterMutation(true)
        return
      }
    } else if (value !== 0) {
      this.selectedDigit = value
    }
    this.emit()
  }

  private handleCandidateColorCellClick(cellIndex: number): boolean {
    if (!this.candidateColorMode) return false
    const state = this.session.getState()
    if (
      this.selectedDigit === null ||
      state.values[cellIndex] !== SUDOKU.emptyCell ||
      !state.notes[cellIndex].includes(this.selectedDigit)
    ) return true
    this.session.toggleCandidateColor(
      cellIndex,
      this.selectedDigit,
      this.selectedCandidateColor,
    )
    this.selectedCell = null
    this.clearTargetCell = null
    this.afterMutation()
    return true
  }

  public clearSelection(): void {
    if (this.selectedCell === null && this.selectedDigit === null && this.clearTargetCell === null) return
    this.selectedCell = null
    this.selectedDigit = null
    this.clearTargetCell = null
    this.emit()
  }

  public enterDigit(digit: number): void {
    const state = this.session.getState()
    if (state.isComplete) return
    if (this.selectedDigit === digit && this.selectedCell === null) {
      this.clearSelection()
      return
    }
    const cellIndex = this.selectedCell
    if (
      cellIndex !== null &&
      this.puzzle.givens.getValue(cellIndex) === 0 &&
      state.values[cellIndex] !== 0
    ) {
      this.selectedDigit = state.values[cellIndex]
      this.clearTargetCell = cellIndex
      this.emit()
      return
    }
    this.selectedDigit = digit
    this.selectedCell = null
    if (cellIndex !== null && this.puzzle.givens.getValue(cellIndex) === 0) {
      this.clearTargetCell = cellIndex
      if (this.notesMode) this.session.toggleNote(cellIndex, digit)
      else this.setPlayerValue(cellIndex, digit)
      this.afterMutation(!this.notesMode)
      return
    }
    this.emit()
  }

  public solveForTesting(): void {
    const state = this.session.getState()
    if (state.isComplete) return
    this.session.completeWithSolution()
    this.selectedCell = null
    this.selectedDigit = null
    this.clearTargetCell = null
    this.afterMutation()
  }

  public clearSelectedCell(): void {
    if (this.session.getState().isComplete) return
    const cellIndex = this.selectedCell ?? this.clearTargetCell
    if (cellIndex === null || this.puzzle.givens.getValue(cellIndex) !== 0) return
    if (!this.canClearCell(this.session.getState(), cellIndex)) return
    this.session.clearValue(cellIndex)
    this.afterMutation()
  }

  public toggleNotesMode(): void {
    if (this.session.getState().isComplete) return
    this.notesMode = !this.notesMode
    if (this.notesMode) this.candidateColorMode = false
    this.emit()
  }
  public toggleCandidateColorMode(): void {
    if (this.session.getState().isComplete) return
    this.candidateColorMode = !this.candidateColorMode
    this.selectedCell = null
    this.clearTargetCell = null
    if (this.candidateColorMode) {
      this.notesMode = false
      this.inspectorActive = false
      this.inspectorCells.clear()
    }
    this.emit()
  }
  public selectCandidateColor(color: CandidateColor): void {
    if (this.session.getState().isComplete) return
    this.selectedCandidateColor = color
    this.emit()
  }
  public clearCandidateColors(): void {
    if (this.session.getState().isComplete) return
    if (this.session.clearCandidateColors()) this.afterMutation()
  }
  public toggleDoubles(): void { this.showDoubles = !this.showDoubles; this.emit() }
  public toggleTriples(): void { this.showTriples = !this.showTriples; this.emit() }
  public toggleDiscoveryPanel(): void {
    this.discoveryPanelOpen = !this.discoveryPanelOpen
    if (!this.discoveryPanelOpen) this.clearDiscoveryState()
    this.emit()
  }
  public toggleStrongLinks(): void { this.strongLinksVisible = !this.strongLinksVisible; this.emit() }
  public togglePatternInspector(): void {
    this.inspectorActive = !this.inspectorActive
    if (this.inspectorActive) this.candidateColorMode = false
    this.selectedCell = null
    this.clearTargetCell = null
    if (!this.inspectorActive) this.inspectorCells.clear()
    this.emit()
  }
  public clearPatternInspector(): void { this.inspectorCells.clear(); this.emit() }
  public toggleAnswerChecking(): void { this.checkAnswers = !this.checkAnswers; this.emit() }
  public fillQuickNotes(): void { if (!this.session.getState().isComplete) { this.session.fillQuickNotes(); this.afterMutation() } }
  public undo(): void {
    if (this.practiceCompleted) return
    const wasComplete = this.session.getState().isComplete
    this.session.undo()
    if (!wasComplete) {
      this.afterMutation()
      return
    }
    if (this.session.getState().isComplete) return
    this.reopenCompletedGame()
  }
  public redo(): void { if (!this.session.getState().isComplete) { this.session.redo(); this.afterMutation() } }
  public getElapsedTimeMs(): number {
    return this.elapsedActiveMs + (this.activeSince === null ? 0 : Date.now() - this.activeSince)
  }

  public setActive(isActive: boolean): void {
    if (isActive && this.activeSince === null) {
      this.activeSince = Date.now()
      return
    }
    if (!isActive && this.activeSince !== null) {
      this.elapsedActiveMs += Date.now() - this.activeSince
      this.activeSince = null
      void this.save()
    }
  }

  public previewHint(): void {
    const values = this.session.getState().values
    const wrongCell = values.findIndex(
      (value, cellIndex) => value !== 0 && value !== this.puzzle.solution.getValue(cellIndex),
    )
    this.hint = wrongCell >= 0
      ? this.hintService.getIncorrectEntryHint(
          new SudokuGrid(values),
          wrongCell,
          this.puzzle.solution.getValue(wrongCell),
        )
      : this.hintService.getNextHint(
          new SudokuGrid(values),
          this.session.getState().candidateEliminations,
        )
    this.hintRevealed = false
    if (this.hint !== null && this.session.recordHintViewed(this.hint)) {
      this.shouldPersistAttempt = true
      void this.save()
    }
    this.emit()
  }

  public toggleHint(): void {
    if (this.hint === null) this.previewHint()
    else this.dismissHint()
  }

  public showHint(): void {
    if (this.hint === null || this.hintRevealed) return
    this.hintRevealed = true
    this.emit()
  }

  public applyHint(): void {
    if (
      this.hint === null ||
      !this.hintRevealed ||
      this.session.getState().isComplete
    ) return
    this.session.applyHint(this.hint, this.settings.autoRemoveCandidates)
    this.selectedCell = this.hint.placement?.cellIndex ?? null
    this.selectedDigit = this.hint.placement?.digit ?? null
    this.clearTargetCell = this.hint.placement?.cellIndex ?? null
    this.hint = null
    this.hintRevealed = false
    this.afterMutation(this.selectedDigit !== null)
  }

  public dismissHint(): void {
    this.hint = null
    this.hintRevealed = false
    this.emit()
  }

  public async reset(): Promise<void> {
    this.session.reset(this.practice?.initialState)
    this.practiceCompleted = false
    this.selectedCell = null
    this.selectedDigit = null
    this.clearTargetCell = null
    this.notesMode = false
    this.candidateColorMode = false
    this.selectedCandidateColor = 'cobalt'
    this.showDoubles = false
    this.showTriples = false
    this.discoveryPanelOpen = false
    this.strongLinksVisible = false
    this.inspectorActive = false
    this.inspectorCells.clear()
    this.checkAnswers = true
    this.hint = null
    this.hintRevealed = false
    this.elapsedActiveMs = 0
    this.startedAt = Date.now()
    this.activeSince = this.startedAt
    this.completionRecorded = false
    this.resetVersion += 1
    this.shouldPersistAttempt = false
    if (this.practice === null) await this.progress.deleteAttempt(this.getPersistenceId())
    this.emit()
  }

  public async save(): Promise<void> {
    if (
      this.practice !== null ||
      this.session.getState().isComplete ||
      !this.shouldPersistAttempt
    ) return
    await this.progress.saveAttempt({
      id: this.getPersistenceId(),
      catalogId: this.catalogId,
      puzzleCode: this.puzzle.code,
      ...this.session.getPersistenceState(),
      completionRecorded: this.completionRecorded,
      activeTimeMs: this.getElapsedTimeMs(),
      startedAt: this.startedAt,
      lastPlayedAt: Date.now(),
    })
  }

  private afterMutation(advanceCompletedDigit = false): void {
    this.persistenceRevision += 1
    this.hint = null
    this.hintRevealed = false
    this.shouldPersistAttempt = this.practice === null
    this.completePracticeExerciseIfTargetReached()
    if (this.session.getState().isComplete) this.candidateColorMode = false
    if (advanceCompletedDigit && !this.session.getState().isComplete) {
      this.advanceCompletedDigit()
    }
    this.emit()
    if (this.practice !== null) return
    if (this.session.getState().isComplete) this.recordCompletion()
    else void this.save()
  }

  private completePracticeExerciseIfTargetReached(): void {
    if (
      this.practice === null ||
      this.practiceCompleted ||
      !this.isPracticeTargetComplete()
    ) return
    this.practiceCompleted = true
    this.session.completeWithSolution()
    this.selectedCell = null
    this.selectedDigit = null
    this.clearTargetCell = null
    this.setActive(false)
  }

  private isPracticeTargetComplete(): boolean {
    if (this.practice === null) return false
    const state = this.session.getState()
    const placement = this.practice.targetStep.placement
    if (placement !== null) {
      return state.values[placement.cellIndex] === placement.digit
    }
    return this.practice.targetStep.eliminations.every((target) =>
      state.candidateEliminations.some((elimination) =>
        elimination.cellIndex === target.cellIndex && elimination.digit === target.digit,
      ),
    )
  }

  private reopenCompletedGame(): void {
    const revision = ++this.persistenceRevision
    this.hint = null
    this.hintRevealed = false
    this.selectedCell = null
    this.selectedDigit = null
    this.clearTargetCell = null
    this.shouldPersistAttempt = true
    this.setActive(true)
    this.emit()
    const pendingCompletion = this.completionRecording ?? Promise.resolve()
    const saveReopenedAttempt = (): void => {
      if (this.persistenceRevision === revision && !this.session.getState().isComplete) {
        void this.save()
      }
    }
    void pendingCompletion.then(saveReopenedAttempt, saveReopenedAttempt)
  }

  private advanceCompletedDigit(): void {
    if (this.selectedDigit === null) return
    const state = this.session.getState()
    const remaining = this.remainingDigitCounter.count(state.values, this.puzzle.solution)
    if (remaining[this.selectedDigit] > 0) return
    this.selectedDigit = this.remainingDigitCounter.findNextIncomplete(
      remaining,
      this.selectedDigit,
    )
    this.selectedCell = null
  }

  private recordCompletion(): void {
    this.setActive(false)
    if (this.completionRecorded) {
      this.shouldPersistAttempt = false
      const revision = this.persistenceRevision
      const pendingCompletion = this.completionRecording ?? Promise.resolve()
      void pendingCompletion.then(() => {
        if (this.persistenceRevision === revision && this.session.getState().isComplete) {
          void this.progress.deleteAttempt(this.getPersistenceId())
        }
      })
      return
    }
    this.completionRecorded = true
    const state = this.session.getState()
    const recording = this.progress.recordCompletion(
      this.getPersistenceId(),
      this.catalogId,
      this.puzzle.code,
      {
        activeTimeMs: this.getElapsedTimeMs(),
        mistakes: state.mistakes,
        hintsUsed: state.hintsUsed,
        completedAt: Date.now(),
      },
    )
    const completionRecording = recording.then(() => undefined)
    this.completionRecording = completionRecording
    const clearCompletionRecording = (): void => {
      if (this.completionRecording === completionRecording) this.completionRecording = null
    }
    void completionRecording.then(clearCompletionRecording, clearCompletionRecording)
  }

  private shouldPlaceSelectedDigit(cellIndex: number, value: number): boolean {
    return (
      !this.notesMode &&
      this.selectedDigit !== null &&
      !this.session.getState().isComplete &&
      value === 0 &&
      this.puzzle.givens.getValue(cellIndex) === 0
    )
  }

  private clearDiscoveryState(): void {
    this.showDoubles = false
    this.showTriples = false
    this.strongLinksVisible = false
    this.inspectorActive = false
    this.candidateColorMode = false
    this.inspectorCells.clear()
  }

  private setPlayerValue(cellIndex: number, digit: number): void {
    const previousMistakes = this.session.getState().mistakes
    this.session.setValue(
      cellIndex,
      digit,
      this.checkAnswers,
      this.settings.autoRemoveCandidates,
    )
    if (
      (this.settings.mistakeVibration || this.settings.mistakeSound) &&
      this.session.getState().mistakes > previousMistakes
    ) this.mistakeFeedback.notify({
      vibration: this.settings.mistakeVibration,
      sound: this.settings.mistakeSound,
    })
  }

  private shouldToggleSelectedNote(cellIndex: number, value: number): boolean {
    return (
      this.notesMode &&
      this.selectedDigit !== null &&
      !this.session.getState().isComplete &&
      value === 0 &&
      this.puzzle.givens.getValue(cellIndex) === 0
    )
  }

  private canClearCell(state: GameSessionState, explicitCell?: number): boolean {
    const cellIndex = explicitCell ?? this.selectedCell ?? this.clearTargetCell
    if (cellIndex === null || this.puzzle.givens.getValue(cellIndex) !== 0) return false
    return state.values[cellIndex] !== 0 ||
      state.notes[cellIndex].length > 0 ||
      state.candidateEliminations.some((item) => item.cellIndex === cellIndex)
  }

  private getPersistenceId(): string { return `${this.catalogId}:${this.puzzle.code}` }
  private emit(): void { this.listeners.forEach((listener) => listener()) }
}