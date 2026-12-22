import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '../SudokuGrid'
import type { LogicalStep } from './LogicalStep'
import { LogicalStepVerifier } from './LogicalStepVerifier'
import { TECHNIQUE_IDS } from './TechniqueRegistry'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('LogicalStepVerifier', () => {
  it('rejects elimination of the certified solution candidate', () => {
    const step = createStep([{ cellIndex: 2, digit: 4 }], null)

    expect(() => new LogicalStepVerifier().verifyTrace(
      SudokuGrid.fromString(PUZZLE),
      SudokuGrid.fromString(SOLUTION),
      [step],
    )).toThrow('eliminates the certified solution candidate')
  })

  it('accepts a correct placement and returns the updated grid', () => {
    const step = createStep([], { cellIndex: 40, digit: 5 })

    const result = new LogicalStepVerifier().verifyTrace(
      SudokuGrid.fromString(PUZZLE),
      SudokuGrid.fromString(SOLUTION),
      [step],
    )

    expect(result.getValue(40)).toBe(5)
  })
})

function createStep(
  eliminations: LogicalStep['eliminations'],
  placement: LogicalStep['placement'],
): LogicalStep {
  return {
    techniqueId: TECHNIQUE_IDS.nakedSingle,
    difficulty: 'entry',
    premiseCells: [],
    eliminations,
    placement,
  }
}