import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '../SudokuGrid'
import { SemanticHintService } from './SemanticHintService'

const PUZZLE =
  '005710000382650709071023600800030147014090530653040008007380460508061972000072300'

describe('SemanticHintService', () => {
  it('returns a presentation-free JSON-serializable deduction', () => {
    const hint = new SemanticHintService().getNextHint(SudokuGrid.fromString(PUZZLE))

    expect(hint).not.toBeNull()
    expect(hint).toMatchObject({
      techniqueId: 'naked-single',
      chainDepth: 0,
      branches: [],
    })
    expect(hint).not.toHaveProperty('technique')
    expect(hint).not.toHaveProperty('difficulty')
    expect(hint).not.toHaveProperty('explanation')
    expect(JSON.parse(JSON.stringify(hint))).toEqual(hint)
  })
})