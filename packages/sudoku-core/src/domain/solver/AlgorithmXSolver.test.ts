import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '../SudokuGrid'
import { AlgorithmXSolver } from './AlgorithmXSolver'

const UNIQUE_PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const UNIQUE_SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const CONFLICTING_PUZZLE =
  '550070000600195000098000060800060003400803001700020006060000280000419005000080079'

describe('AlgorithmXSolver', () => {
  it('returns the single valid solution for a unique puzzle', () => {
    const result = new AlgorithmXSolver().solve(SudokuGrid.fromString(UNIQUE_PUZZLE))

    expect(result.status).toBe('unique')
    expect(result.solutionCount).toBe(1)
    expect(result.solution?.toString()).toBe(UNIQUE_SOLUTION)
  })

  it('rejects conflicting givens', () => {
    const result = new AlgorithmXSolver().solve(SudokuGrid.fromString(CONFLICTING_PUZZLE))

    expect(result.status).toBe('none')
    expect(result.solution).toBeNull()
  })

  it('stops after proving an empty grid has multiple solutions', () => {
    const result = new AlgorithmXSolver().solve(SudokuGrid.empty())

    expect(result.status).toBe('multiple')
    expect(result.solutionCount).toBe(2)
  })
})