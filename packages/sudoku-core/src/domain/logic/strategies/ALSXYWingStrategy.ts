import { SUDOKU } from '../../../constants'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'
import {
  AlmostLockedSetAnalyzer,
  type AlmostLockedSet,
} from './AlmostLockedSetAnalyzer'

interface LinkedSet {
  readonly set: AlmostLockedSet
  readonly restrictedCandidates: readonly number[]
}

export class ALSXYWingStrategy extends LogicalStrategy {
  private readonly analyzer: AlmostLockedSetAnalyzer

  public constructor(analyzer = new AlmostLockedSetAnalyzer()) {
    super()
    this.analyzer = analyzer
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const sets = this.analyzer.find(board)
    for (const center of sets) {
      const linkedSets = sets
        .filter((set) => set !== center && !this.overlaps(set, center))
        .map((set) => ({
          set,
          restrictedCandidates: this.analyzer.restrictedCommonCandidates(
            set,
            center,
            board,
          ),
        }))
        .filter((linked) => linked.restrictedCandidates.length > 0)
      for (let firstIndex = 0; firstIndex < linkedSets.length; firstIndex += 1) {
        for (let secondIndex = firstIndex + 1; secondIndex < linkedSets.length; secondIndex += 1) {
          const first = linkedSets[firstIndex]
          const second = linkedSets[secondIndex]
          if (this.overlaps(first.set, second.set)) continue
          const step = this.findLinkedStep(board, first, center, second)
          if (step !== null) return step
        }
      }
    }
    return null
  }

  private findLinkedStep(
    board: LogicalBoard,
    first: LinkedSet,
    center: AlmostLockedSet,
    second: LinkedSet,
  ): LogicalStep | null {
    for (const firstRcc of first.restrictedCandidates) {
      for (const secondRcc of second.restrictedCandidates) {
        if (firstRcc === secondRcc) continue
        const commonEndDigits = [...first.set.candidates].filter((digit) =>
          digit !== firstRcc &&
          digit !== secondRcc &&
          second.set.candidates.has(digit),
        )
        for (const digit of commonEndDigits) {
          const instances = [
            ...this.analyzer.instances(first.set, board, digit),
            ...this.analyzer.instances(second.set, board, digit),
          ]
          const premiseCells = new Set([
            ...first.set.cells,
            ...center.cells,
            ...second.set.cells,
          ])
          const eliminations = Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
            .filter((cellIndex) =>
              !premiseCells.has(cellIndex) &&
              board.getCandidates(cellIndex).has(digit) &&
              instances.every((instance) => this.analyzer.sees(cellIndex, instance)),
            )
            .map((cellIndex) => ({ cellIndex, digit }))
          if (eliminations.length === 0) continue
          return {
            techniqueId: TECHNIQUE_IDS.alsXyWing,
            difficulty: 'master',
            premiseCells: [...premiseCells],
            eliminations,
            placement: null,
          }
        }
      }
    }
    return null
  }

  private overlaps(first: AlmostLockedSet, second: AlmostLockedSet): boolean {
    return first.cells.some((cellIndex) => second.cells.includes(cellIndex))
  }
}