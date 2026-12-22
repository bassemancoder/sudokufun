import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { SeededRandom } from '../generator/SeededRandom'
import { SolvedGridGenerator } from '../generator/SolvedGridGenerator'
import { AlgorithmXSolver } from './AlgorithmXSolver'
import { MrvSolver } from './MrvSolver'

const UNIQUE_PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'

describe('independent exact solvers', () => {
  it('agree on status and solution for a unique puzzle', () => {
    const grid = SudokuGrid.fromString(UNIQUE_PUZZLE)
    const algorithmXResult = new AlgorithmXSolver().solve(grid)
    const mrvResult = new MrvSolver().solve(grid)

    expect(mrvResult.status).toBe(algorithmXResult.status)
    expect(mrvResult.solution?.toString()).toBe(algorithmXResult.solution?.toString())
  })

  it('agree across deterministic generated clue masks', () => {
    const algorithmX = new AlgorithmXSolver()
    const mrv = new MrvSolver()
    const solvedGridGenerator = new SolvedGridGenerator()

    for (let sample = 0; sample < 12; sample += 1) {
      const random = new SeededRandom(BigInt(10_000 + sample))
      const solution = solvedGridGenerator.generate(random)
      const clueCount = 30 + sample
      const retainedCells = new Set(random.shuffle(
        Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) => cellIndex),
      ).slice(0, clueCount))
      const grid = new SudokuGrid(
        solution.getValues().map((value, cellIndex) =>
          retainedCells.has(cellIndex) ? value : SUDOKU.emptyCell,
        ),
      )

      const algorithmXResult = algorithmX.solve(grid)
      const mrvResult = mrv.solve(grid)
      expect(algorithmXResult.status, `sample ${sample}`).toBe(mrvResult.status)
      expect(algorithmXResult.solutionCount, `sample ${sample}`).toBe(mrvResult.solutionCount)
      if (algorithmXResult.status === 'unique') {
        expect(algorithmXResult.solution?.toString(), `sample ${sample}`)
          .toBe(mrvResult.solution?.toString())
      }
    }
  })
})
