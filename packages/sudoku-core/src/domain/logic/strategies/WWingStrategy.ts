import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class WWingStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.topology = topology
    this.combinations = combinations
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const bivalueCells = Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
      .filter((cellIndex) => board.isEmpty(cellIndex) && board.getCandidates(cellIndex).size === 2)
    for (const [firstWing, secondWing] of this.combinations.build(bivalueCells, 2)) {
      const pair = [...board.getCandidates(firstWing)]
      if (!this.sameCandidates(board, secondWing, pair)) continue
      for (const linkDigit of pair) {
        const eliminationDigit = pair.find((digit) => digit !== linkDigit)!
        const bridge = this.findStrongBridge(board, firstWing, secondWing, linkDigit)
        if (bridge === null) continue
        const eliminations = this.getEliminations(board, firstWing, secondWing, eliminationDigit)
        if (eliminations.length === 0) continue
        return {
          techniqueId: TECHNIQUE_IDS.wWing,
          difficulty: 'hard',
          premiseCells: [firstWing, ...bridge, secondWing],
          eliminations,
          placement: null,
        }
      }
    }
    return null
  }

  private findStrongBridge(
    board: LogicalBoard,
    firstWing: number,
    secondWing: number,
    digit: number,
  ): readonly [number, number] | null {
    const firstPeers = new Set(this.topology.getPeers(firstWing))
    const secondPeers = new Set(this.topology.getPeers(secondWing))
    for (const house of this.topology.getHouses()) {
      const candidates = house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
      if (
        candidates.length === 2 &&
        ((firstPeers.has(candidates[0]) && secondPeers.has(candidates[1])) ||
          (firstPeers.has(candidates[1]) && secondPeers.has(candidates[0])))
      ) {
        return [candidates[0], candidates[1]]
      }
    }
    return null
  }

  private getEliminations(
    board: LogicalBoard,
    firstWing: number,
    secondWing: number,
    digit: number,
  ): CandidateChange[] {
    const firstPeers = new Set(this.topology.getPeers(firstWing))
    return this.topology.getPeers(secondWing)
      .filter((cellIndex) =>
        firstPeers.has(cellIndex) &&
        cellIndex !== firstWing &&
        cellIndex !== secondWing &&
        board.getCandidates(cellIndex).has(digit),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private sameCandidates(
    board: LogicalBoard,
    cellIndex: number,
    expected: readonly number[],
  ): boolean {
    const candidates = board.getCandidates(cellIndex)
    return candidates.size === expected.length && expected.every((digit) => candidates.has(digit))
  }
}