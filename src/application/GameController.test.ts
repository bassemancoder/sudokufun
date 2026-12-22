import { describe, expect, it, vi } from 'vitest'
import { SudokuGrid } from '@sudokufun/core/model'
import type { ProgressRepository } from '../data/ProgressRepository'
import { DEFAULT_SETTINGS } from '../data/SettingsRepository'
import { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { GameController } from './GameController'
import type { MistakeFeedbackOptions } from './MistakeFeedback'
import type { PreparedPracticeExercise } from './PracticePuzzlePreparation'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('GameController mistake feedback', () => {
  it('signals feedback when a checked placement is incorrect', () => {
    const notify = vi.fn()
    const controller = createController({ vibration: true, sound: false }, notify)

    controller.selectCell(2)
    controller.enterDigit(1)

    expect(controller.getViewModel().mistakes).toBe(1)
    expect(notify).toHaveBeenCalledWith({ vibration: true, sound: false })
  })

  it('does not signal feedback when the setting is disabled', () => {
    const notify = vi.fn()
    const controller = createController({ vibration: false, sound: false }, notify)

    controller.enterDigit(1)
    controller.selectCell(2)

    expect(controller.getViewModel().mistakes).toBe(1)
    expect(notify).not.toHaveBeenCalled()
  })

  it('does not signal feedback for a correct placement', () => {
    const notify = vi.fn()
    const controller = createController({ vibration: true, sound: true }, notify)

    controller.selectCell(2)
    controller.enterDigit(4)

    expect(controller.getViewModel().mistakes).toBe(0)
    expect(notify).not.toHaveBeenCalled()
  })
})

describe('GameController discovery', () => {
  it('clears all discovery state when the panel closes', () => {
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
    )
    controller.enterDigit(1)
    controller.toggleDiscoveryPanel()
    controller.toggleStrongLinks()
    controller.toggleDoubles()
    controller.toggleTriples()
    controller.togglePatternInspector()
    controller.selectCell(2)

    controller.toggleDiscoveryPanel()

    const view = controller.getViewModel()
    expect(view.selectedDigit).toBe(1)
    expect(view.showDoubles).toBe(false)
    expect(view.showTriples).toBe(false)
    expect(view.discovery).toMatchObject({
      panelOpen: false,
      strongLinksVisible: false,
      inspectorActive: false,
    })
    expect(view.discovery.strongLinks).toEqual([])
    expect(view.discovery.inspectorCells.size).toBe(0)
    expect(view.discovery.commonVisibilityCells.size).toBe(0)
    expect(view.discovery.candidateUnion).toEqual([])
  })
})

describe('GameController candidate colors', () => {
  it('colors selected candidates and keeps the digit active', () => {
    const progress = createProgressRepository()
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
      progress,
    )
    controller.fillQuickNotes()
    controller.enterDigit(4)
    controller.toggleDiscoveryPanel()
    controller.toggleCandidateColorMode()

    controller.selectCell(2)

    expect(controller.getViewModel()).toMatchObject({
      selectedDigit: 4,
      candidateColorMode: true,
      selectedCandidateColor: 'cobalt',
      candidateColorMarks: [{ cellIndex: 2, digit: 4, color: 'cobalt' }],
    })
    expect(progress.saveAttempt).toHaveBeenCalled()

    controller.selectCandidateColor('green')
    controller.selectCell(2)
    expect(controller.getViewModel().candidateColorMarks).toEqual([
      { cellIndex: 2, digit: 4, color: 'green' },
    ])
  })

  it('keeps Notes, Candidate colors, and Pattern Inspector mutually exclusive', () => {
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
    )
    controller.toggleNotesMode()
    controller.toggleCandidateColorMode()
    expect(controller.getViewModel()).toMatchObject({
      notesMode: false,
      candidateColorMode: true,
      discovery: { inspectorActive: false },
    })

    controller.togglePatternInspector()
    expect(controller.getViewModel()).toMatchObject({
      candidateColorMode: false,
      discovery: { inspectorActive: true },
    })

    controller.toggleCandidateColorMode()
    controller.toggleNotesMode()
    expect(controller.getViewModel()).toMatchObject({
      notesMode: true,
      candidateColorMode: false,
    })
  })

  it('exits color mode when Discovery closes without clearing marks', () => {
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
    )
    controller.fillQuickNotes()
    controller.enterDigit(4)
    controller.toggleDiscoveryPanel()
    controller.toggleCandidateColorMode()
    controller.selectCell(2)

    controller.toggleDiscoveryPanel()

    expect(controller.getViewModel()).toMatchObject({
      candidateColorMode: false,
      candidateColorMarks: [{ cellIndex: 2, digit: 4, color: 'cobalt' }],
      discovery: { panelOpen: false },
    })
  })
})

describe('GameController testing tools', () => {
  it('solves the puzzle and records completion once', () => {
    const recordCompletion = vi.fn(async () => undefined)
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
      createProgressRepository(recordCompletion),
    )

    controller.solveForTesting()
    controller.solveForTesting()

    const view = controller.getViewModel()
    expect(view.values.join('')).toBe(SOLUTION)
    expect(view.isComplete).toBe(true)
    expect(recordCompletion).toHaveBeenCalledOnce()
  })
})

describe('GameController hint disclosure', () => {
  it('requires revealing a counted hint before it can be applied', () => {
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
    )
    const initialValues = controller.getViewModel().values

    controller.previewHint()

    expect(controller.getViewModel()).toMatchObject({
      hintsUsed: 1,
      hintRevealed: false,
      hint: { technique: 'Naked Single' },
    })
    controller.applyHint()
    expect(controller.getViewModel().values).toEqual(initialValues)

    controller.showHint()
    expect(controller.getViewModel().hintRevealed).toBe(true)
    controller.applyHint()

    expect(controller.getViewModel().values).not.toEqual(initialValues)
    expect(controller.getViewModel().hint).toBeNull()
    expect(controller.getViewModel().hintRevealed).toBe(false)
  })
})

describe('GameController practice exercises', () => {
  it('finishes a placement exercise without recording normal progress', () => {
    const recordCompletion = vi.fn(async () => undefined)
    const progress = createProgressRepository(recordCompletion)
    const practice = createPracticeExercise({
      techniqueId: 'naked-single',
      difficulty: 'entry',
      premiseCells: [2],
      eliminations: [],
      placement: { cellIndex: 2, digit: 4 },
    })
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
      progress,
      practice,
    )

    controller.selectCell(2)
    controller.enterDigit(4)

    expect(controller.getViewModel()).toMatchObject({
      isComplete: true,
      practice: { techniqueId: 'naked-single', completed: true },
    })
    expect(recordCompletion).not.toHaveBeenCalled()
    expect(progress.saveAttempt).not.toHaveBeenCalled()
  })

  it('finishes an elimination exercise after every target candidate is removed', () => {
    const practice = createPracticeExercise({
      techniqueId: 'x-wing',
      difficulty: 'medium',
      premiseCells: [2],
      eliminations: [{ cellIndex: 2, digit: 4 }],
      placement: null,
    }, [[2, [1, 4]]])
    const controller = createController(
      { vibration: false, sound: false },
      vi.fn(),
      createProgressRepository(),
      practice,
    )

    controller.enterDigit(4)
    controller.toggleNotesMode()
    controller.selectCell(2)

    expect(controller.getViewModel()).toMatchObject({
      isComplete: true,
      practice: { techniqueId: 'x-wing', completed: true },
    })
  })
})

function createController(
  feedback: MistakeFeedbackOptions,
  notify: (options: MistakeFeedbackOptions) => void,
  progress = createProgressRepository(),
  practice?: PreparedPracticeExercise,
): GameController {
  const puzzle = new PuzzleDefinition(
    SudokuGrid.fromString(PUZZLE),
    SudokuGrid.fromString(SOLUTION),
    {
      difficulty: 'easy',
      index: 1,
      effortScore: 12,
      hardestTechniqueId: 'hidden-single',
      maximumChainDepth: 0,
      techniqueHistogram: { 'hidden-single': 1 },
      techniqueVersion: 1,
    },
  )
  return new GameController(
    puzzle,
    'catalog-v3',
    progress,
    undefined,
    {
      ...DEFAULT_SETTINGS,
      mistakeVibration: feedback.vibration,
      mistakeSound: feedback.sound,
    },
    { notify },
    practice,
  )
}

function createProgressRepository(
  recordCompletion = vi.fn(async () => undefined),
): ProgressRepository {
  return {
    deleteAttempt: vi.fn(async () => undefined),
    recordCompletion,
    saveAttempt: vi.fn(async () => undefined),
  } as unknown as ProgressRepository
}

function createPracticeExercise(
  targetStep: PreparedPracticeExercise['targetStep'],
  notesByCell: readonly (readonly [number, readonly number[]])[] = [],
): PreparedPracticeExercise {
  const notes = Array.from({ length: PUZZLE.length }, () => [] as number[])
  notesByCell.forEach(([cellIndex, cellNotes]) => { notes[cellIndex] = [...cellNotes] })
  return {
    techniqueId: targetStep.techniqueId,
    targetStep,
    initialState: {
      values: SudokuGrid.fromString(PUZZLE).getValues(),
      notes,
      candidateEliminations: [],
      mistakes: 0,
      hintsUsed: 0,
      viewedHintKeys: [],
      undoStack: [],
      redoStack: [],
    },
  }
}