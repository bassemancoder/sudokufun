import { describe, expect, it } from 'vitest'
import { LogicalSolver } from '@sudokufun/core/logic'
import { SudokuGrid } from '@sudokufun/core/model'
import { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { PracticePuzzlePreparation } from './PracticePuzzlePreparation'

const GIVENS = '050704029800000305000530040000400082000651000740008000010045000405000001280109050'
const SOLUTION = '356784129874912365192536847561473982928651734743298516619345278435827691287169453'

describe('PracticePuzzlePreparation', () => {
  it('prepares a curated puzzle immediately before its selected technique', () => {
    const puzzle = new PuzzleDefinition(
      SudokuGrid.fromString(GIVENS),
      SudokuGrid.fromString(SOLUTION),
      {
        difficulty: 'medium',
        index: 1,
        effortScore: 124,
        hardestTechniqueId: 'skyscraper',
        featuredTechniqueId: 'x-wing',
        maximumChainDepth: 0,
        techniqueHistogram: {
          'hidden-single': 11,
          'naked-single': 39,
          'block-elimination': 3,
          skyscraper: 2,
          'x-wing': 1,
        },
        techniqueVersion: 4,
      },
    )

    const prepared = new PracticePuzzlePreparation().prepare(puzzle, 'x-wing')
    const nextStep = new LogicalSolver().findNextStep(
      new SudokuGrid(prepared.initialState.values),
      prepared.initialState.candidateEliminations,
    )

    expect(prepared.targetStep.techniqueId).toBe('x-wing')
    expect(nextStep?.techniqueId).toBe('x-wing')
    expect(prepared.initialState.values).not.toEqual(puzzle.givens.getValues())
    expect(prepared.initialState.values).not.toEqual(puzzle.solution.getValues())
    expect(prepared.initialState.notes.some((notes) => notes.length > 0)).toBe(true)
  })
})