import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'
import { AlmostLockedSetAnalyzer, type AlmostLockedSet } from './AlmostLockedSetAnalyzer'

export class AlmostLockedSetStrategy extends LogicalStrategy {
  private readonly analyzer: AlmostLockedSetAnalyzer

  public constructor(topology = new SudokuTopology()) {
    super()
    this.analyzer = new AlmostLockedSetAnalyzer(topology)
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const sets = this.analyzer.find(board)
    for (let firstIndex = 0; firstIndex < sets.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < sets.length; secondIndex += 1) {
        const first = sets[firstIndex]
        const second = sets[secondIndex]
        if (this.sameCells(first, second)) continue
        const commonDigits = [...first.candidates].filter((digit) => second.candidates.has(digit))
        if (commonDigits.length < 2) continue
        const restricted = this.analyzer.restrictedCommonCandidates(first, second, board)
        if (restricted.length !== 1) continue

        for (const digit of commonDigits) {
          if (digit === restricted[0]) continue
          const instances = [
            ...this.analyzer.instances(first, board, digit),
            ...this.analyzer.instances(second, board, digit),
          ]
          const patternCells = new Set([...first.cells, ...second.cells])
          const eliminations = Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) => cellIndex)
            .filter((cellIndex) =>
              !patternCells.has(cellIndex) &&
              board.getCandidates(cellIndex).has(digit) &&
              instances.every((instance) => this.analyzer.sees(cellIndex, instance)),
            )
            .map((cellIndex) => ({ cellIndex, digit }))
          if (eliminations.length === 0) continue
          return {
            techniqueId: TECHNIQUE_IDS.almostLockedSet,
            difficulty: 'master',
            premiseCells: [...patternCells],
            eliminations,
            placement: null,
          }
        }
      }
    }
    return null
  }

  private sameCells(first: AlmostLockedSet, second: AlmostLockedSet): boolean {
    return first.cells.length === second.cells.length && first.cells.every((cell, index) => cell === second.cells[index])
  }
}
