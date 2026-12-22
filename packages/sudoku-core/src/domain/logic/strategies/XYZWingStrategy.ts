import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class XYZWingStrategy extends LogicalStrategy {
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
    for (let pivotCell = 0; pivotCell < SUDOKU.cellCount; pivotCell += 1) {
      const pivotCandidates = board.getCandidates(pivotCell)
      if (!board.isEmpty(pivotCell) || pivotCandidates.size !== 3) continue
      const wings = this.topology.getPeers(pivotCell).filter((cellIndex) => {
        const candidates = board.getCandidates(cellIndex)
        return board.isEmpty(cellIndex) && candidates.size === 2 &&
          [...candidates].every((digit) => pivotCandidates.has(digit))
      })

      for (const [firstWing, secondWing] of this.combinations.build(wings, 2)) {
        const shared = [...board.getCandidates(firstWing)]
          .filter((digit) => board.getCandidates(secondWing).has(digit))
        const union = new Set([
          ...board.getCandidates(firstWing),
          ...board.getCandidates(secondWing),
        ])
        if (shared.length !== 1 || union.size !== 3) continue
        const eliminations = this.getEliminations(
          board,
          pivotCell,
          firstWing,
          secondWing,
          shared[0],
        )
        if (eliminations.length === 0) continue
        return {
          techniqueId: TECHNIQUE_IDS.xyzWing,
          difficulty: 'medium',
          premiseCells: [pivotCell, firstWing, secondWing],
          eliminations,
          placement: null,
        }
      }
    }
    return null
  }

  private getEliminations(
    board: LogicalBoard,
    pivotCell: number,
    firstWing: number,
    secondWing: number,
    digit: number,
  ): CandidateChange[] {
    const firstPeers = new Set(this.topology.getPeers(firstWing))
    const secondPeers = new Set(this.topology.getPeers(secondWing))
    const premises = new Set([pivotCell, firstWing, secondWing])
    return this.topology.getPeers(pivotCell)
      .filter((cellIndex) =>
        !premises.has(cellIndex) &&
        firstPeers.has(cellIndex) &&
        secondPeers.has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }
}