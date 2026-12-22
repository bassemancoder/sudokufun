import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '@sudokufun/core/model'
import type { CandidateChange, TechniqueId } from '@sudokufun/core/logic'
import type { SemanticHint } from '@sudokufun/core/hints'
import { HintService } from './HintService'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const MEDIUM_PUZZLE =
  '390120000020006000400300005700000630040638010038000002900004003000800050000051064'
const SCREENSHOT_GRID =
  '954167238006283594328549000007800020200605803080002600000928000892750300000006982'

describe('HintService', () => {
  it('returns an explained logical placement without changing the grid', () => {
    const grid = SudokuGrid.fromString(PUZZLE)
    const hint = new HintService().getNextHint(grid)

    expect(hint?.technique).toBe('Naked Single')
    expect(hint?.placement).toEqual({ cellIndex: 40, digit: 5 })
    expect(hint?.eliminations).toEqual([])
    expect(hint?.details.conclusions).toEqual([{
      cellIndex: 40,
      coordinate: 'r5c5',
      action: 'place',
      digits: [5],
      valueBefore: 0,
      valueAfter: 5,
      candidatesBefore: [5],
      candidatesAfter: [],
    }])
    expect(hint?.details.units.map((unit) => unit.label)).toEqual(
      expect.arrayContaining(['Row 5', 'Column 5', 'Box 5']),
    )
    expect(hint?.details.strategy).toMatchObject({
      summary: 'A cell has only one legal candidate.',
      rule: 'Place the sole candidate after row, column, and box exclusions.',
      lessonNumber: 1,
      difficulty: 'entry',
      uniquenessDependent: false,
    })
    expect(hint?.details.strategy.evidence).toContain(
      'Conclusion: place 5 at r5c5; candidates {5} -> {}.',
    )
    expect(grid.toString()).toBe(PUZZLE)
  })

  it('returns an elimination step without compressing the unlocked placement', () => {
    const hint = new HintService(new FixtureHintProvider('x-wing', [0, 8, 72, 80]))
      .getNextHint(SudokuGrid.empty())

    expect(hint?.technique).toBe('X-Wing')
    expect(hint?.techniqueId).toBe('x-wing')
    expect(hint?.pivotCell).toBeNull()
    expect(hint?.eliminations).toEqual([{ cellIndex: 10, digit: 3 }])
    expect(hint?.placement).toBeNull()
    expect(hint?.details.conclusions[0]).toMatchObject({
      coordinate: 'r2c2',
      action: 'eliminate',
      digits: [3],
    })
  })

  it('keeps X-Wing, Naked Pair, and Hidden Single as three separate hints', () => {
    const service = new HintService()
    const values = [...SudokuGrid.fromString(MEDIUM_PUZZLE).getValues()]
    const eliminations: CandidateChange[] = []

    while (true) {
      const hint = service.getNextHint(new SudokuGrid(values), eliminations)
      expect(hint).not.toBeNull()
      if (hint!.technique === 'X-Wing') {
        expect(hint!.eliminations).toEqual([
          { cellIndex: 11, digit: 1 },
          { cellIndex: 64, digit: 1 },
          { cellIndex: 69, digit: 1 },
        ])
        eliminations.push(...hint!.eliminations)
        break
      }
      if (hint!.placement !== null) values[hint!.placement.cellIndex] = hint!.placement.digit
      else eliminations.push(...hint!.eliminations)
    }

    const pair = service.getNextHint(new SudokuGrid(values), eliminations)
    expect(pair?.technique).toBe('Naked Pair')
    expect(pair?.placement).toBeNull()
    eliminations.push(...pair!.eliminations)

    const single = service.getNextHint(new SudokuGrid(values), eliminations)
    expect(single?.technique).toBe('Hidden Single')
    expect(single?.placement).toEqual({ cellIndex: 55, digit: 5 })
  })
})

describe('HintService wing pivots', () => {
  it.each([
    'xy-wing',
    'xyz-wing',
  ] as const)('identifies the %s pivot cell', (techniqueId) => {
    const hint = new HintService(new FixtureHintProvider(techniqueId, [10, 11, 19]))
      .getNextHint(SudokuGrid.empty())

    expect(hint?.pivotCell).toBe(10)
    expect(hint?.premiseCells).toEqual([10, 11, 19])
  })

  it.each([
    'xy-wing',
    'xyz-wing',
  ] as const)('explains the highlighted %s pivot when a wing comes before it on the board', (techniqueId) => {
    const hint = new HintService(new FixtureHintProvider(techniqueId, [11, 10, 19]))
      .getNextHint(SudokuGrid.empty())

    expect(hint?.pivotCell).toBe(11)
    expect(hint?.details.strategy.evidence).toEqual(expect.arrayContaining([
      expect.stringMatching(/^Pivot cell: r2c3 /),
      expect.stringMatching(/^Wing cells: r2c2 .* and r3c2 /),
    ]))
  })
})

describe('HintService candidate eliminations', () => {
  it('does not repeat candidates the player already removed from notes', () => {
    const service = new HintService()
    const grid = SudokuGrid.fromString(SCREENSHOT_GRID)

    expect(service.getNextHint(grid)?.eliminations).toEqual([
      { cellIndex: 61, digit: 6 },
      { cellIndex: 62, digit: 6 },
    ])
    const next = service.getNextHint(grid, [
      { cellIndex: 61, digit: 6 },
      { cellIndex: 62, digit: 6 },
    ])

    expect(next?.eliminations).toEqual([
      { cellIndex: 73, digit: 3 },
      { cellIndex: 74, digit: 3 },
    ])
    expect(next?.details.conclusions.every((conclusion) =>
      conclusion.candidatesBefore.includes(3) &&
      !conclusion.candidatesAfter.includes(3),
    )).toBe(true)
  })
})

describe('HintService incorrect entries', () => {
  it('describes an incorrect entry as an exact correction', () => {
    const values = [...SudokuGrid.fromString(PUZZLE).getValues()]
    values[2] = 1

    const hint = new HintService().getIncorrectEntryHint(
      new SudokuGrid(values),
      2,
      4,
    )

    expect(hint.details.conclusions).toContainEqual({
      cellIndex: 2,
      coordinate: 'r1c3',
      action: 'correct',
      digits: [4],
      valueBefore: 1,
      valueAfter: 4,
      candidatesBefore: [],
      candidatesAfter: [],
    })
    expect(hint.details.strategy).toEqual({
      summary: 'An entered digit does not match the puzzle solution.',
      rule: 'Correct the entry before continuing with logical strategies.',
      lessonNumber: null,
      difficulty: null,
      uniquenessDependent: false,
      evidence: ['Correction: replace 1 with 4 at r1c3.'],
    })
  })
})

class FixtureHintProvider {
  private readonly techniqueId: TechniqueId
  private readonly premiseCells: readonly number[]

  public constructor(
    techniqueId: TechniqueId,
    premiseCells: readonly number[],
  ) {
    this.techniqueId = techniqueId
    this.premiseCells = premiseCells
  }

  public getNextHint(): SemanticHint {
    return {
      techniqueId: this.techniqueId,
      premiseCells: this.premiseCells,
      eliminations: [{ cellIndex: this.techniqueId === 'x-wing' ? 10 : 20, digit: 3 }],
      placement: null,
      chainDepth: 0,
      branches: [],
    }
  }
}