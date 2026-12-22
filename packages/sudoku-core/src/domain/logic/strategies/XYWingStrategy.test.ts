import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { SudokuGrid } from '../../SudokuGrid'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { XYWingStrategy } from './XYWingStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

const PIVOT_CELL = 0
const FIRST_WING_CELL = 3
const SECOND_WING_CELL = 27
const TARGET_CELL = 30

describe('XYWingStrategy', () => {
  it('eliminates Z from a cell that sees both XY-Wing wings', () => {
    const board = createBoard([2, 3])

    const step = new XYWingStrategy().find(board)

    expect(step?.techniqueId).toBe('xy-wing')
    expect(step?.difficulty).toBe('medium')
    expect(step?.premiseCells).toEqual([PIVOT_CELL, FIRST_WING_CELL, SECOND_WING_CELL])
    expect(step?.eliminations).toContainEqual({ cellIndex: TARGET_CELL, digit: 3 })
    expect(step?.placement).toBeNull()
  })

  it('rejects wings that do not share the same Z candidate', () => {
    const board = createBoard([2, 4])

    expect(new XYWingStrategy().find(board)).toBeNull()
  })
})

function createBoard(secondWingCandidates: readonly number[]): LogicalBoard {
  const board = new LogicalBoard(SudokuGrid.empty())
  board.apply(createRestrictionStep([
    [PIVOT_CELL, [1, 2]],
    [FIRST_WING_CELL, [1, 3]],
    [SECOND_WING_CELL, secondWingCandidates],
  ]))
  return board
}

function createRestrictionStep(
  restrictions: readonly (readonly [number, readonly number[]])[],
): LogicalStep {
  return {
    techniqueId: TECHNIQUE_IDS.nakedSingle,
    difficulty: 'easy',
    premiseCells: [],
    eliminations: restrictions.flatMap(([cellIndex, candidates]) =>
      SUDOKU.digits
        .filter((digit) => !candidates.includes(digit))
        .map((digit) => ({ cellIndex, digit })),
    ),
    placement: null,
  }
}