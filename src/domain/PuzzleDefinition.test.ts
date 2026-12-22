import { describe, expect, it } from 'vitest'
import { PuzzleDefinition } from './PuzzleDefinition'
import { SudokuGrid } from '@sudokufun/core/model'

const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

describe('PuzzleDefinition', () => {
  it('uses the centralized Expert share-code prefix', () => {
    const puzzle = new PuzzleDefinition(
      SudokuGrid.empty(),
      SudokuGrid.fromString(SOLUTION),
      {
        difficulty: 'expert',
        index: 1,
        effortScore: 100,
        hardestTechniqueId: 'empty-rectangle',
        maximumChainDepth: 0,
        techniqueHistogram: { 'empty-rectangle': 1 },
        techniqueVersion: 1,
      },
    )

    expect(puzzle.code).toBe('X-00001')
  })

  it('uses an explicit identity without a catalog index', () => {
    const puzzle = new PuzzleDefinition(
      SudokuGrid.empty(),
      SudokuGrid.fromString(SOLUTION),
      {
        difficulty: 'medium',
        effortScore: 100,
        hardestTechniqueId: 'empty-rectangle',
        maximumChainDepth: 0,
        techniqueHistogram: { 'empty-rectangle': 1 },
        techniqueVersion: 1,
      },
      'G1-M-2L2RPISX',
    )

    expect(puzzle.code).toBe('G1-M-2L2RPISX')
  })
})