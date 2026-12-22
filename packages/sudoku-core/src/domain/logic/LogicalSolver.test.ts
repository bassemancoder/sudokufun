import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '../SudokuGrid'
import { AlgorithmXSolver } from '../solver/AlgorithmXSolver'
import { LogicalSolver } from './LogicalSolver'
import { LogicalStepVerifier } from './LogicalStepVerifier'

const EASY_PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const EXPERT_PUZZLE =
  '100007090030020008009600500005300900010080002600004000300000010040000007007000300'
const XY_WING_PUZZLE =
  '586000200402005070070300000000610400760040028004058000000006010050100802003000756'
const HIDDEN_SINGLE_PUZZLE =
  '584000003603000091000026804240008306000637000706500089408760000160000908300000617'

describe('LogicalSolver', () => {
  it('solves a naked-singles puzzle and rates it Entry', () => {
    const result = new LogicalSolver().solve(SudokuGrid.fromString(EASY_PUZZLE))

    expect(result.solved).toBe(true)
    expect(result.difficulty).toBe('entry')
    expect(result.steps.every((step) => step.placement !== null)).toBe(true)
  })

  it('returns a valid partial trace when bounded human techniques stall', () => {
    const givens = SudokuGrid.fromString(EXPERT_PUZZLE)
    const result = new LogicalSolver().solve(givens)
    const solution = new AlgorithmXSolver().solve(givens).solution!

    expect(() => new LogicalStepVerifier().verifyTrace(givens, solution, result.steps)).not.toThrow()
    expect(result.solved).toBe(false)
    expect(result.steps.length).toBeGreaterThan(0)
  })

  it('returns an auditable chain through the next placement', () => {
    const steps = new LogicalSolver().findNextPlacement(SudokuGrid.fromString(EASY_PUZZLE))

    expect(steps).toHaveLength(1)
    expect(steps[0].placement).not.toBeNull()
  })

  it('stalls when a puzzle needs a technique above the configured ceiling', () => {
    const grid = SudokuGrid.fromString(HIDDEN_SINGLE_PUZZLE)
    const solver = new LogicalSolver()

    expect(solver.solveThrough(grid, 'entry').solved).toBe(false)
    expect(solver.solveThrough(grid, 'easy').solved).toBe(true)
  })

  it('uses XY-Wing while solving the migrated Medium fixture', () => {
    const result = new LogicalSolver().solve(SudokuGrid.fromString(XY_WING_PUZZLE))

    expect(result.solved).toBe(true)
    expect(result.difficulty).toBe('medium')
    expect(result.steps.some((step) => step.techniqueId === 'xy-wing')).toBe(true)
  })
})