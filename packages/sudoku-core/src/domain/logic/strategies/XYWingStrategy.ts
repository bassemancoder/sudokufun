import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface WingDefinition {
  readonly cellIndex: number
  readonly pivotDigit: number
  readonly eliminationDigit: number
}

export class XYWingStrategy extends LogicalStrategy {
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
      if (!board.isEmpty(pivotCell) || pivotCandidates.size !== 2) continue
      const wings = this.getWings(board, pivotCell, pivotCandidates)

      for (const [firstWing, secondWing] of this.combinations.build(wings, 2)) {
        if (!this.formXYWing(firstWing, secondWing)) continue
        const eliminations = this.getEliminations(board, pivotCell, firstWing, secondWing)
        if (eliminations.length === 0) continue
        return this.createStep(pivotCell, firstWing, secondWing, eliminations)
      }
    }
    return null
  }

  private getWings(
    board: LogicalBoard,
    pivotCell: number,
    pivotCandidates: ReadonlySet<number>,
  ): WingDefinition[] {
    return this.topology.getPeers(pivotCell).flatMap((cellIndex) => {
      const candidates = board.getCandidates(cellIndex)
      if (!board.isEmpty(cellIndex) || candidates.size !== 2) return []
      const sharedDigits = [...candidates].filter((digit) => pivotCandidates.has(digit))
      const extraDigits = [...candidates].filter((digit) => !pivotCandidates.has(digit))
      if (sharedDigits.length !== 1 || extraDigits.length !== 1) return []
      return [{
        cellIndex,
        pivotDigit: sharedDigits[0],
        eliminationDigit: extraDigits[0],
      }]
    })
  }

  private formXYWing(firstWing: WingDefinition, secondWing: WingDefinition): boolean {
    return (
      firstWing.pivotDigit !== secondWing.pivotDigit &&
      firstWing.eliminationDigit === secondWing.eliminationDigit
    )
  }

  private getEliminations(
    board: LogicalBoard,
    pivotCell: number,
    firstWing: WingDefinition,
    secondWing: WingDefinition,
  ): CandidateChange[] {
    const firstPeers = new Set(this.topology.getPeers(firstWing.cellIndex))
    const excludedCells = new Set([pivotCell, firstWing.cellIndex, secondWing.cellIndex])
    return this.topology.getPeers(secondWing.cellIndex)
      .filter((cellIndex) =>
        firstPeers.has(cellIndex) &&
        !excludedCells.has(cellIndex) &&
        board.getCandidates(cellIndex).has(firstWing.eliminationDigit),
      )
      .map((cellIndex) => ({
        cellIndex,
        digit: firstWing.eliminationDigit,
      }))
  }

  private createStep(
    pivotCell: number,
    firstWing: WingDefinition,
    secondWing: WingDefinition,
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.xyWing,
      difficulty: 'medium',
      premiseCells: [pivotCell, firstWing.cellIndex, secondWing.cellIndex],
      eliminations,
      placement: null,
    }
  }
}