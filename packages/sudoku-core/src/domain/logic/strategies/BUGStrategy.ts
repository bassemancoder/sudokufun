import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class BUGStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const unsolvedCells = Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
      .filter((cellIndex) => board.isEmpty(cellIndex))
    const nonBivalueCells = unsolvedCells.filter(
      (cellIndex) => board.getCandidates(cellIndex).size !== 2,
    )
    if (nonBivalueCells.length !== 1) return null
    const pivotCell = nonBivalueCells[0]
    if (board.getCandidates(pivotCell).size !== 3) return null

    const pivotHouses = [
      this.topology.getRowCells(this.topology.getRowIndex(pivotCell)),
      this.topology.getColumnCells(this.topology.getColumnIndex(pivotCell)),
      this.topology.getBoxCells(this.topology.getBoxIndex(pivotCell)),
    ]
    const value = [...board.getCandidates(pivotCell)].find((digit) =>
      pivotHouses.every((house) => this.countCandidate(board, house, digit) === 3),
    )
    if (value === undefined) return null
    return {
      techniqueId: TECHNIQUE_IDS.bug,
      difficulty: 'hard',
      premiseCells: [pivotCell, ...pivotHouses.flat()],
      eliminations: [],
      placement: { cellIndex: pivotCell, digit: value },
    }
  }

  private countCandidate(
    board: LogicalBoard,
    house: readonly number[],
    digit: number,
  ): number {
    return house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit)).length
  }
}