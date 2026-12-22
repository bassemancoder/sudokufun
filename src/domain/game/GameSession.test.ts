import { describe, expect, it } from 'vitest'
import { PuzzleDefinition } from '../PuzzleDefinition'
import { SudokuGrid } from '@sudokufun/core/model'
import { HintService } from '../hint/HintService'
import { GameSession } from './GameSession'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

function createSession(): GameSession {
  const puzzle = new PuzzleDefinition(
    SudokuGrid.fromString(PUZZLE),
    SudokuGrid.fromString(SOLUTION),
    { difficulty: 'easy', index: 1, effortScore: 12, hardestTechniqueId: 'hidden-single', maximumChainDepth: 0, techniqueHistogram: { 'hidden-single': 1 }, techniqueVersion: 1 },
  )
  return new GameSession(puzzle)
}

describe('GameSession', () => {
  it('fills all local candidates as one undoable operation', () => {
    const session = createSession()

    expect(session.fillQuickNotes()).toBe(true)
    expect(session.getState().notes[2]).toEqual([1, 2, 4])

    session.undo()
    expect(session.getState().notes[2]).toEqual([])

    session.redo()
    expect(session.getState().notes[2]).toEqual([1, 2, 4])
  })

  it('colors displayed candidates as undoable persistent markup', () => {
    const session = createSession()
    session.fillQuickNotes()

    expect(session.toggleCandidateColor(2, 4, 'cobalt')).toBe(true)
    expect(session.getState().candidateColorMarks).toEqual([
      { cellIndex: 2, digit: 4, color: 'cobalt' },
    ])
    expect(session.toggleCandidateColor(2, 4, 'green')).toBe(true)
    expect(session.getState().candidateColorMarks[0].color).toBe('green')

    session.undo()
    expect(session.getState().candidateColorMarks[0].color).toBe('cobalt')
    session.redo()
    expect(session.getState().candidateColorMarks[0].color).toBe('green')

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      session.getPersistenceState(),
    )
    expect(restored.getState().candidateColorMarks).toEqual([
      { cellIndex: 2, digit: 4, color: 'green' },
    ])
  })

  it('toggles colors off and ignores candidates that are not displayed', () => {
    const session = createSession()
    session.fillQuickNotes()

    expect(session.toggleCandidateColor(2, 4, 'yellow')).toBe(true)
    expect(session.toggleCandidateColor(2, 4, 'yellow')).toBe(true)
    expect(session.getState().candidateColorMarks).toEqual([])
    expect(session.toggleCandidateColor(2, 3, 'yellow')).toBe(false)
    expect(session.getState().canUndo).toBe(true)
  })

  it('removes candidate colors with notes, placements, and hints', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.toggleCandidateColor(2, 4, 'cobalt')
    session.toggleCandidateColor(6, 4, 'green')

    session.toggleNote(2, 4)
    expect(session.getState().candidateColorMarks).toEqual([
      { cellIndex: 6, digit: 4, color: 'green' },
    ])

    session.setValue(2, 4)
    expect(session.getState().candidateColorMarks).toEqual([])
    session.undo()
    expect(session.getState().candidateColorMarks).toEqual([
      { cellIndex: 6, digit: 4, color: 'green' },
    ])
  })

  it('removes and restores a colored candidate with a hint elimination', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.toggleCandidateColor(2, 4, 'yellow')

    session.applyHint({
      techniqueId: 'x-wing',
      technique: 'X-Wing',
      pivotCell: null,
      premiseCells: [2, 6, 74, 78],
      eliminations: [{ cellIndex: 2, digit: 4 }],
      placement: null,
      explanation: 'Fixture elimination.',
      details: { premises: [], conclusions: [], units: [], strategy: { summary: '', rule: '', lessonNumber: null, difficulty: null, uniquenessDependent: false, evidence: [] } },
    })

    expect(session.getState().candidateColorMarks).toEqual([])
    session.undo()
    expect(session.getState().candidateColorMarks).toEqual([
      { cellIndex: 2, digit: 4, color: 'yellow' },
    ])
  })

  it('respects auto-removal when pruning peer candidate colors', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.toggleCandidateColor(6, 4, 'green')

    session.setValue(2, 4, false, false)
    expect(session.getState().candidateColorMarks).toEqual([
      { cellIndex: 6, digit: 4, color: 'green' },
    ])
    session.undo()
    session.setValue(2, 4)
    expect(session.getState().candidateColorMarks).toEqual([])
  })

  it('normalizes legacy snapshots without candidate colors', () => {
    const original = createSession()
    original.fillQuickNotes()
    const persistence = original.getPersistenceState()

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      { ...persistence, candidateColorMarks: undefined },
    )

    expect(restored.getState().candidateColorMarks).toEqual([])
  })

  it('migrates legacy colors and discards stale or duplicate saved marks', () => {
    const original = createSession()
    original.fillQuickNotes()
    const persistence = original.getPersistenceState()

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      {
        ...persistence,
        candidateColorMarks: [
          { cellIndex: 2, digit: 4, color: 'amber' as never },
          { cellIndex: 2, digit: 4, color: 'green' },
          { cellIndex: 2, digit: 3, color: 'yellow' },
          { cellIndex: 0, digit: 5, color: 'cobalt' },
        ],
      },
    )

    expect(restored.getState().candidateColorMarks).toEqual([
      { cellIndex: 2, digit: 4, color: 'yellow' },
    ])
  })

  it('clears all candidate colors as one undoable operation', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.toggleCandidateColor(2, 1, 'cobalt')
    session.toggleCandidateColor(2, 4, 'green')

    expect(session.clearCandidateColors()).toBe(true)
    expect(session.getState().candidateColorMarks).toEqual([])
    session.undo()
    expect(session.getState().candidateColorMarks).toHaveLength(2)
    expect(session.clearCandidateColors()).toBe(true)
  })

  it('places a value and removes the digit from peer notes atomically', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.setValue(2, 4)

    expect(session.getState().values[2]).toBe(4)
    expect(session.getState().notes[6]).not.toContain(4)

    session.undo()
    expect(session.getState().values[2]).toBe(0)
    expect(session.getState().notes[6]).toContain(4)
  })

  it('keeps peer notes when automatic candidate removal is disabled', () => {
    const session = createSession()
    session.fillQuickNotes()

    session.setValue(2, 4, false, false)

    expect(session.getState().values[2]).toBe(4)
    expect(session.getState().notes[2]).toEqual([])
    expect(session.getState().notes[6]).toContain(4)
  })

  it('undoes and redoes the move that completed the puzzle', () => {
    const session = createSession()
    const solution = SudokuGrid.fromString(SOLUTION).getValues()
    session.getState().values.forEach((value, cellIndex) => {
      if (value === 0) session.setValue(cellIndex, solution[cellIndex])
    })

    expect(session.getState().isComplete).toBe(true)
    session.undo()
    expect(session.getState().isComplete).toBe(false)
    expect(session.getState().canRedo).toBe(true)

    session.redo()
    expect(session.getState().isComplete).toBe(true)
  })

  it('clears a cell value, notes, and candidate eliminations as one operation', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.toggleNote(2, 4)

    session.clearValue(2)

    expect(session.getState().values[2]).toBe(0)
    expect(session.getState().notes[2]).toEqual([])
    expect(session.getState().candidateEliminations).not.toContainEqual({ cellIndex: 2, digit: 4 })

    session.undo()
    expect(session.getState().notes[2]).toEqual([1, 2])
    expect(session.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })
  })

  it('keeps mistake counts historical when a move is undone', () => {
    const session = createSession()
    session.setValue(2, 1, true)
    session.undo()

    expect(session.getState().mistakes).toBe(1)
  })

  it('restores serialized values, notes, counters, and history', () => {
    const original = createSession()
    original.fillQuickNotes()
    original.setValue(2, 1, true)
    const restored = new GameSession(
      new PuzzleDefinition(
        SudokuGrid.fromString(PUZZLE),
        SudokuGrid.fromString(SOLUTION),
        { difficulty: 'easy', index: 1, effortScore: 12, hardestTechniqueId: 'hidden-single', maximumChainDepth: 0, techniqueHistogram: { 'hidden-single': 1 }, techniqueVersion: 1 },
      ),
      undefined,
      undefined,
      original.getPersistenceState(),
    )

    restored.undo()
    expect(restored.getState().values[2]).toBe(0)
    expect(restored.getState().mistakes).toBe(1)
    expect(restored.getState().notes[2]).toEqual([1, 2, 4])
  })

  it('applies a hint as one historical transaction', () => {
    const session = createSession()
    const hint = new HintService().getNextHint(new SudokuGrid(session.getState().values))

    expect(hint).not.toBeNull()
    expect(hint!.placement).not.toBeNull()
    session.applyHint(hint!)
    expect(session.getState().hintsUsed).toBe(1)
    expect(session.getState().values[hint!.placement!.cellIndex]).toBe(hint!.placement!.digit)

    session.undo()
    expect(session.getState().values[hint!.placement!.cellIndex]).toBe(0)
    expect(session.getState().hintsUsed).toBe(1)
  })

  it('counts the same viewed hint only once across preview, restore, and apply', () => {
    const session = createSession()
    const hint = new HintService().getNextHint(new SudokuGrid(session.getState().values))!

    expect(session.recordHintViewed(hint)).toBe(true)
    expect(session.recordHintViewed(hint)).toBe(false)
    expect(session.getState().hintsUsed).toBe(1)

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      session.getPersistenceState(),
    )
    expect(restored.recordHintViewed(hint)).toBe(false)
    restored.applyHint(hint)
    expect(restored.getState().hintsUsed).toBe(1)
  })

  it('applies candidate eliminations as one undoable hint', () => {
    const session = createSession()
    session.fillQuickNotes()

    session.applyHint({
      techniqueId: 'x-wing',
      technique: 'X-Wing',
      pivotCell: null,
      premiseCells: [2, 6, 74, 78],
      eliminations: [{ cellIndex: 2, digit: 4 }],
      placement: null,
      explanation: 'Fixture elimination.',
      details: { premises: [], conclusions: [], units: [], strategy: { summary: '', rule: '', lessonNumber: null, difficulty: null, uniquenessDependent: false, evidence: [] } },
    })

    expect(session.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })
    expect(session.getState().notes[2]).not.toContain(4)
    expect(session.getState().hintsUsed).toBe(1)

    session.fillQuickNotes()
    expect(session.getState().notes[2]).not.toContain(4)

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      session.getPersistenceState(),
    )
    expect(restored.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })
    expect(restored.getState().notes[2]).not.toContain(4)

    session.undo()
    expect(session.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })
    session.undo()
    expect(session.getState().candidateEliminations).toEqual([])
    expect(session.getState().notes[2]).toContain(4)
  })

  it('keeps manual note removals synchronized with solver eliminations', () => {
    const session = createSession()
    session.fillQuickNotes()

    session.toggleNote(2, 4)
    expect(session.getState().notes[2]).not.toContain(4)
    expect(session.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })

    session.toggleNote(2, 4)
    expect(session.getState().notes[2]).toContain(4)
    expect(session.getState().candidateEliminations).not.toContainEqual({ cellIndex: 2, digit: 4 })
  })

  it('infers manual removals from a saved complete candidate grid', () => {
    const original = createSession()
    original.fillQuickNotes()
    const persistence = original.getPersistenceState()
    const legacyNotes = persistence.notes.map((notes, cellIndex) =>
      cellIndex === 2 ? notes.filter((digit) => digit !== 4) : notes,
    )

    const restored = new GameSession(
      createSessionPuzzle(),
      undefined,
      undefined,
      { ...persistence, notes: legacyNotes, candidateEliminations: [] },
    )

    expect(restored.getState().candidateEliminations).toContainEqual({ cellIndex: 2, digit: 4 })
  })

  it('resets all mutable attempt state without creating undo history', () => {
    const session = createSession()
    session.fillQuickNotes()
    session.setValue(2, 1, true)
    session.applyHint({
      techniqueId: 'x-wing',
      technique: 'X-Wing',
      pivotCell: null,
      premiseCells: [6, 8, 69, 71],
      eliminations: [{ cellIndex: 3, digit: 2 }],
      placement: null,
      explanation: 'Fixture elimination.',
      details: { premises: [], conclusions: [], units: [], strategy: { summary: '', rule: '', lessonNumber: null, difficulty: null, uniquenessDependent: false, evidence: [] } },
    })

    session.reset()
    const state = session.getState()
    expect(state.values).toEqual(SudokuGrid.fromString(PUZZLE).getValues())
    expect(state.notes.every((notes) => notes.length === 0)).toBe(true)
    expect(state.candidateEliminations).toEqual([])
    expect(state.mistakes).toBe(0)
    expect(state.hintsUsed).toBe(0)
    expect(state.canUndo).toBe(false)
    expect(state.canRedo).toBe(false)
  })

  it('rejects saved state that changes an immutable given', () => {
    const values = [...SudokuGrid.fromString(PUZZLE).getValues()]
    values[0] = 1

    expect(() => new GameSession(
      new PuzzleDefinition(
        SudokuGrid.fromString(PUZZLE),
        SudokuGrid.fromString(SOLUTION),
        { difficulty: 'easy', index: 1, effortScore: 12, hardestTechniqueId: 'hidden-single', maximumChainDepth: 0, techniqueHistogram: { 'hidden-single': 1 }, techniqueVersion: 1 },
      ),
      undefined,
      undefined,
      {
        values,
        notes: Array.from({ length: 81 }, () => []),
        mistakes: 0,
        hintsUsed: 0,
        undoStack: [],
        redoStack: [],
      },
    )).toThrow('cannot change puzzle givens')
  })
})

function createSessionPuzzle(): PuzzleDefinition {
  return new PuzzleDefinition(
    SudokuGrid.fromString(PUZZLE),
    SudokuGrid.fromString(SOLUTION),
    { difficulty: 'easy', index: 1, effortScore: 12, hardestTechniqueId: 'hidden-single', maximumChainDepth: 0, techniqueHistogram: { 'hidden-single': 1 }, techniqueVersion: 1 },
  )
}