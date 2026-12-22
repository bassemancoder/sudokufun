import { SUDOKU } from '../../constants'
import { CandidateCalculator } from '@sudokufun/core/model'
import { PuzzleDefinition } from '../PuzzleDefinition'
import { SudokuGrid } from '@sudokufun/core/model'
import { SudokuTopology } from '@sudokufun/core/model'
import type { HintProposal } from '../hint/HintProposal'
import type { CandidateChange } from '@sudokufun/core/logic'
import {
  CANDIDATE_COLORS,
  type CandidateColor,
  type CandidateColorMark,
  type GameSessionPersistence,
  type GameSessionState,
  type GameSnapshot,
} from './GameSnapshot'

export class GameSession {
  private readonly puzzle: PuzzleDefinition
  private readonly candidates: CandidateCalculator
  private readonly topology: SudokuTopology
  private values: number[]
  private notes: Set<number>[]
  private candidateEliminations: CandidateChange[] = []
  private candidateColorMarks: CandidateColorMark[] = []
  private undoStack: GameSnapshot[] = []
  private redoStack: GameSnapshot[] = []
  private mistakes = 0
  private hintsUsed = 0
  private viewedHintKeys = new Set<string>()

  public constructor(
    puzzle: PuzzleDefinition,
    candidates = new CandidateCalculator(),
    topology = new SudokuTopology(),
    persistedState?: GameSessionPersistence,
  ) {
    this.puzzle = puzzle
    this.candidates = candidates
    this.topology = topology
    this.values = [...puzzle.givens.getValues()]
    this.notes = Array.from({ length: SUDOKU.cellCount }, () => new Set<number>())
    if (persistedState !== undefined) {
      this.restorePersistence(persistedState)
    }
  }

  public setValue(
    cellIndex: number,
    digit: number,
    checkAnswer = false,
    autoRemoveCandidates = true,
  ): void {
    this.assertEditable(cellIndex)
    if (!SUDOKU.digits.includes(digit as (typeof SUDOKU.digits)[number])) {
      throw new Error('A player value must be a digit from 1 through 9.')
    }

    this.recordChange(() => {
      this.values[cellIndex] = digit
      this.notes[cellIndex].clear()
      this.removeCandidateColors((mark) => mark.cellIndex === cellIndex)
      if (autoRemoveCandidates) {
        for (const peerIndex of this.topology.getPeers(cellIndex)) {
          this.notes[peerIndex].delete(digit)
          this.removeCandidateColors((mark) =>
            mark.cellIndex === peerIndex && mark.digit === digit,
          )
        }
      }
    })

    if (checkAnswer && digit !== this.puzzle.solution.getValue(cellIndex)) {
      this.mistakes += 1
    }
    if (this.isComplete()) this.candidateColorMarks = []
  }

  public clearValue(cellIndex: number): void {
    this.assertEditable(cellIndex)
    this.recordChange(() => {
      this.values[cellIndex] = SUDOKU.emptyCell
      this.notes[cellIndex].clear()
      this.removeCandidateColors((mark) => mark.cellIndex === cellIndex)
      this.candidateEliminations = this.candidateEliminations.filter(
        (item) => item.cellIndex !== cellIndex,
      )
    })
  }

  public toggleNote(cellIndex: number, digit: number): void {
    this.assertEditable(cellIndex)
    if (this.values[cellIndex] !== SUDOKU.emptyCell) {
      return
    }

    this.recordChange(() => {
      if (this.notes[cellIndex].has(digit)) {
        this.notes[cellIndex].delete(digit)
        this.removeCandidateColors((mark) =>
          mark.cellIndex === cellIndex && mark.digit === digit,
        )
        const available = this.candidates.getCandidates(new SudokuGrid(this.values), cellIndex)
        if (available.has(digit) && !this.hasElimination({ cellIndex, digit })) {
          this.candidateEliminations.push({ cellIndex, digit })
        }
      } else {
        this.notes[cellIndex].add(digit)
        this.candidateEliminations = this.candidateEliminations.filter((item) =>
          item.cellIndex !== cellIndex || item.digit !== digit,
        )
      }
    })
  }

  public fillQuickNotes(): boolean {
    if (this.isComplete()) return false
    const grid = new SudokuGrid(this.values)
    if (grid.hasConflicts()) {
      return false
    }

    const calculatedNotes = this.candidates.getAllCandidates(grid)
    const hasImpossibleCell = calculatedNotes.some(
      (cellNotes, cellIndex) =>
        this.values[cellIndex] === SUDOKU.emptyCell && cellNotes.size === 0,
    )
    if (hasImpossibleCell) {
      return false
    }

    this.recordChange(() => {
      this.notes = calculatedNotes.map((cellNotes) => new Set(cellNotes))
      for (const elimination of this.candidateEliminations) {
        this.notes[elimination.cellIndex].delete(elimination.digit)
      }
      this.candidateColorMarks = this.candidateColorMarks.filter((mark) =>
        this.notes[mark.cellIndex].has(mark.digit),
      )
    })
    return true
  }

  public toggleCandidateColor(
    cellIndex: number,
    digit: number,
    color: CandidateColor,
  ): boolean {
    this.assertEditable(cellIndex)
    if (!CANDIDATE_COLORS.includes(color) || !this.notes[cellIndex].has(digit)) return false
    this.recordChange(() => {
      const existing = this.candidateColorMarks.find((mark) =>
        mark.cellIndex === cellIndex && mark.digit === digit,
      )
      this.removeCandidateColors((mark) =>
        mark.cellIndex === cellIndex && mark.digit === digit,
      )
      if (existing?.color !== color) {
        this.candidateColorMarks.push({ cellIndex, digit, color })
      }
    })
    return true
  }

  public clearCandidateColors(): boolean {
    if (this.candidateColorMarks.length === 0) return false
    this.recordChange(() => { this.candidateColorMarks = [] })
    return true
  }

  public applyHint(proposal: HintProposal, autoRemoveCandidates = true): void {
    if (proposal.placement !== null) this.assertEditable(proposal.placement.cellIndex)
    proposal.eliminations.forEach((elimination) => this.assertElimination(elimination))
    if (proposal.placement === null && proposal.eliminations.length === 0) {
      throw new Error('A hint must place or eliminate at least one candidate.')
    }
    this.recordHintViewed(proposal)
    this.recordChange(() => {
      for (const elimination of proposal.eliminations) {
        if (!this.hasElimination(elimination)) this.candidateEliminations.push(elimination)
        this.notes[elimination.cellIndex].delete(elimination.digit)
        this.removeCandidateColors((mark) =>
          mark.cellIndex === elimination.cellIndex && mark.digit === elimination.digit,
        )
      }
      if (proposal.placement !== null) {
        const placement = proposal.placement
        this.values[placement.cellIndex] = placement.digit
        this.notes[placement.cellIndex].clear()
        this.removeCandidateColors((mark) => mark.cellIndex === placement.cellIndex)
        if (autoRemoveCandidates) {
          for (const peerIndex of this.topology.getPeers(placement.cellIndex)) {
            this.notes[peerIndex].delete(placement.digit)
            this.removeCandidateColors((mark) =>
              mark.cellIndex === peerIndex && mark.digit === placement.digit,
            )
          }
        }
      }
    })
    if (this.isComplete()) this.candidateColorMarks = []
  }

  public recordHintViewed(proposal: HintProposal): boolean {
    const key = this.getHintKey(proposal)
    if (this.viewedHintKeys.has(key)) return false
    this.viewedHintKeys.add(key)
    this.hintsUsed += 1
    return true
  }

  public reset(state?: GameSessionPersistence): void {
    if (state !== undefined) {
      this.restorePersistence(state)
      return
    }
    this.values = [...this.puzzle.givens.getValues()]
    this.notes = Array.from({ length: SUDOKU.cellCount }, () => new Set<number>())
    this.candidateEliminations = []
    this.candidateColorMarks = []
    this.undoStack = []
    this.redoStack = []
    this.mistakes = 0
    this.hintsUsed = 0
    this.viewedHintKeys.clear()
  }

  public completeWithSolution(): void {
    if (this.isComplete()) return
    this.recordChange(() => {
      this.values = [...this.puzzle.solution.getValues()]
      this.notes = Array.from({ length: SUDOKU.cellCount }, () => new Set<number>())
      this.candidateEliminations = []
      this.candidateColorMarks = []
    })
  }

  public undo(): void {
    const previous = this.undoStack.pop()
    if (previous === undefined) {
      return
    }
    this.redoStack.push(this.createSnapshot())
    this.restore(previous)
  }

  public redo(): void {
    if (this.isComplete()) return
    const next = this.redoStack.pop()
    if (next === undefined) {
      return
    }
    this.undoStack.push(this.createSnapshot())
    this.restore(next)
  }

  public getState(): GameSessionState {
    const snapshot = this.createSnapshot()
    return {
      ...snapshot,
      candidateEliminations: snapshot.candidateEliminations ?? [],
      candidateColorMarks: snapshot.candidateColorMarks ?? [],
      mistakes: this.mistakes,
      hintsUsed: this.hintsUsed,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      isComplete: snapshot.values.every(
        (value, cellIndex) => value === this.puzzle.solution.getValue(cellIndex),
      ),
    }
  }

  public getPersistenceState(): GameSessionPersistence {
    return {
      ...this.createSnapshot(),
      candidateEliminations: this.candidateEliminations.map((item) => ({ ...item })),
      candidateColorMarks: this.candidateColorMarks.map((mark) => ({ ...mark })),
      mistakes: this.mistakes,
      hintsUsed: this.hintsUsed,
      viewedHintKeys: [...this.viewedHintKeys],
      undoStack: this.undoStack.map((snapshot) => this.cloneSnapshot(snapshot)),
      redoStack: this.redoStack.map((snapshot) => this.cloneSnapshot(snapshot)),
    }
  }

  private recordChange(change: () => void): void {
    this.undoStack.push(this.createSnapshot())
    this.redoStack = []
    change()
  }

  private createSnapshot(): GameSnapshot {
    return {
      values: [...this.values],
      notes: this.notes.map((cellNotes) => [...cellNotes].sort()),
      candidateEliminations: this.candidateEliminations.map((item) => ({ ...item })),
      candidateColorMarks: this.candidateColorMarks.map((mark) => ({ ...mark })),
    }
  }

  private restore(snapshot: GameSnapshot): void {
    this.values = [...snapshot.values]
    this.notes = snapshot.notes.map((cellNotes) => new Set(cellNotes))
    this.candidateEliminations = (snapshot.candidateEliminations ?? []).map((item) => ({ ...item }))
    this.candidateColorMarks = (snapshot.candidateColorMarks ?? []).map((mark) => ({ ...mark }))
  }

  private restorePersistence(state: GameSessionPersistence): void {
    const normalizedState: GameSessionPersistence = {
      ...state,
      ...this.normalizeCandidateColors(state),
      undoStack: state.undoStack.map((snapshot) => this.normalizeCandidateColors(snapshot)),
      redoStack: state.redoStack.map((snapshot) => this.normalizeCandidateColors(snapshot)),
    }
    this.assertSnapshot(normalizedState)
    normalizedState.undoStack.forEach((snapshot) => this.assertSnapshot(snapshot))
    normalizedState.redoStack.forEach((snapshot) => this.assertSnapshot(snapshot))
    this.restore(normalizedState)
    this.inferSavedNoteEliminations(normalizedState)
    this.mistakes = normalizedState.mistakes
    this.hintsUsed = normalizedState.hintsUsed
    this.viewedHintKeys = new Set(normalizedState.viewedHintKeys ?? [])
    this.undoStack = normalizedState.undoStack.map((snapshot) => this.cloneSnapshot(snapshot))
    this.redoStack = normalizedState.redoStack.map((snapshot) => this.cloneSnapshot(snapshot))
  }

  private normalizeCandidateColors(snapshot: GameSnapshot): GameSnapshot {
    if (
      snapshot.values.length !== SUDOKU.cellCount ||
      snapshot.notes.length !== SUDOKU.cellCount
    ) return { ...snapshot, candidateColorMarks: [] }
    const candidateColorMarks: CandidateColorMark[] = []
    const colorKeys = new Set<string>()
    for (const mark of snapshot.candidateColorMarks ?? []) {
      const normalized = this.normalizeCandidateColorMark(snapshot, mark, colorKeys)
      if (normalized !== null) candidateColorMarks.push(normalized)
    }
    return { ...snapshot, candidateColorMarks }
  }

  private normalizeCandidateColorMark(
    snapshot: GameSnapshot,
    mark: CandidateColorMark,
    colorKeys: Set<string>,
  ): CandidateColorMark | null {
    const color = this.normalizeCandidateColor(mark.color)
    const key = `${mark.cellIndex}:${mark.digit}`
    if (
      color === null ||
      colorKeys.has(key) ||
      !Number.isInteger(mark.cellIndex) ||
      mark.cellIndex < 0 ||
      mark.cellIndex >= SUDOKU.cellCount ||
      !SUDOKU.digits.includes(mark.digit as (typeof SUDOKU.digits)[number]) ||
      snapshot.values[mark.cellIndex] !== SUDOKU.emptyCell ||
      !snapshot.notes[mark.cellIndex].includes(mark.digit)
    ) return null
    colorKeys.add(key)
    return { cellIndex: mark.cellIndex, digit: mark.digit, color }
  }

  private normalizeCandidateColor(color: unknown): CandidateColor | null {
    if (color === 'amber' || color === 'coral') return 'yellow'
    return CANDIDATE_COLORS.includes(color as CandidateColor)
      ? color as CandidateColor
      : null
  }

  private cloneSnapshot(snapshot: GameSnapshot): GameSnapshot {
    return {
      values: [...snapshot.values],
      notes: snapshot.notes.map((cellNotes) => [...cellNotes]),
      candidateEliminations: (snapshot.candidateEliminations ?? []).map((item) => ({ ...item })),
      candidateColorMarks: (snapshot.candidateColorMarks ?? []).map((mark) => ({ ...mark })),
    }
  }

  private getHintKey(proposal: HintProposal): string {
    const placement = proposal.placement === null
      ? '-'
      : `${proposal.placement.cellIndex}:${proposal.placement.digit}`
    const eliminations = proposal.eliminations
      .map(({ cellIndex, digit }) => `${cellIndex}:${digit}`)
      .sort()
      .join(',')
    return `${proposal.techniqueId ?? proposal.technique}|${placement}|${eliminations}`
  }

  private assertSnapshot(snapshot: GameSnapshot): void {
    if (
      snapshot.values.length !== SUDOKU.cellCount ||
      snapshot.notes.length !== SUDOKU.cellCount
    ) {
      throw new Error('Saved game state does not match a Sudoku board.')
    }
    new SudokuGrid(snapshot.values)
    snapshot.values.forEach((value, cellIndex) => {
      const given = this.puzzle.givens.getValue(cellIndex)
      if (given !== SUDOKU.emptyCell && value !== given) {
        throw new Error('Saved game state cannot change puzzle givens.')
      }
      const notes = snapshot.notes[cellIndex]
      if (value !== SUDOKU.emptyCell && notes.length > 0) {
        throw new Error('Filled cells cannot contain saved notes.')
      }
      if (notes.some((digit) => !SUDOKU.digits.includes(digit as (typeof SUDOKU.digits)[number]))) {
        throw new Error('Saved notes must contain digits from 1 through 9.')
      }
    })
    this.assertCandidateEliminations(snapshot)
    this.assertCandidateColors(snapshot)
  }

  private assertCandidateEliminations(snapshot: GameSnapshot): void {
    for (const elimination of snapshot.candidateEliminations ?? []) {
      if (
        !Number.isInteger(elimination.cellIndex) ||
        elimination.cellIndex < 0 ||
        elimination.cellIndex >= SUDOKU.cellCount ||
        !SUDOKU.digits.includes(elimination.digit as (typeof SUDOKU.digits)[number])
      ) {
        throw new Error('Saved candidate eliminations must reference valid candidates.')
      }
    }
  }

  private assertCandidateColors(snapshot: GameSnapshot): void {
    const colorKeys = new Set<string>()
    for (const mark of snapshot.candidateColorMarks ?? []) {
      const key = `${mark.cellIndex}:${mark.digit}`
      if (
        !Number.isInteger(mark.cellIndex) ||
        mark.cellIndex < 0 ||
        mark.cellIndex >= SUDOKU.cellCount ||
        !SUDOKU.digits.includes(mark.digit as (typeof SUDOKU.digits)[number]) ||
        !CANDIDATE_COLORS.includes(mark.color) ||
        colorKeys.has(key) ||
        snapshot.values[mark.cellIndex] !== SUDOKU.emptyCell ||
        !snapshot.notes[mark.cellIndex].includes(mark.digit)
      ) {
        throw new Error('Saved candidate colors must reference unique displayed candidates.')
      }
      colorKeys.add(key)
    }
  }

  private assertElimination(elimination: CandidateChange): void {
    this.assertEditable(elimination.cellIndex)
    if (!SUDOKU.digits.includes(elimination.digit as (typeof SUDOKU.digits)[number])) {
      throw new Error('A hint elimination must be a digit from 1 through 9.')
    }
  }

  private hasElimination(elimination: CandidateChange): boolean {
    return this.candidateEliminations.some((item) =>
      item.cellIndex === elimination.cellIndex && item.digit === elimination.digit,
    )
  }

  private removeCandidateColors(predicate: (mark: CandidateColorMark) => boolean): void {
    this.candidateColorMarks = this.candidateColorMarks.filter((mark) => !predicate(mark))
  }

  private inferSavedNoteEliminations(snapshot: GameSnapshot): void {
    const grid = new SudokuGrid(snapshot.values)
    const calculated = this.candidates.getAllCandidates(grid)
    const hasCompleteCandidateGrid = snapshot.values.every((value, cellIndex) =>
      value !== SUDOKU.emptyCell ||
      (snapshot.notes[cellIndex].length > 0 && snapshot.notes[cellIndex].every(
        (digit) => calculated[cellIndex].has(digit),
      )),
    )
    if (!hasCompleteCandidateGrid) return
    calculated.forEach((candidates, cellIndex) => {
      candidates.forEach((digit) => {
        const elimination = { cellIndex, digit }
        if (!snapshot.notes[cellIndex].includes(digit) && !this.hasElimination(elimination)) {
          this.candidateEliminations.push(elimination)
        }
      })
    })
  }

  private assertEditable(cellIndex: number): void {
    if (this.isComplete()) {
      throw new Error('A completed puzzle cannot be edited.')
    }
    if (this.puzzle.givens.getValue(cellIndex) !== SUDOKU.emptyCell) {
      throw new Error('Given cells cannot be edited.')
    }
  }

  private isComplete(): boolean {
    return this.values.every(
      (value, cellIndex) => value === this.puzzle.solution.getValue(cellIndex),
    )
  }
}