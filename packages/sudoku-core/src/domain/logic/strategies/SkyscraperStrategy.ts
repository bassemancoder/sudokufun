import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class SkyscraperStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.topology = topology
    this.combinations = combinations
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      const rowStep = this.findOrientation(board, digit, true)
      if (rowStep !== null) return rowStep
      const columnStep = this.findOrientation(board, digit, false)
      if (columnStep !== null) return columnStep
    }
    return null
  }

  private findOrientation(
    board: LogicalBoard,
    digit: number,
    rowsAreBase: boolean,
  ): LogicalStep | null {
    const strings = Array.from({ length: SUDOKU.size }, (_, index) => ({
      index,
      cells: this.candidateCells(board, index, digit, rowsAreBase),
    })).filter((item) => item.cells.length === 2)
    for (const [first, second] of this.combinations.build(strings, 2)) {
      const sharedCoverIndexes = first.cells
        .map((cellIndex) => this.coverIndex(cellIndex, rowsAreBase))
        .filter((coverIndex) => second.cells.some((cellIndex) =>
          this.coverIndex(cellIndex, rowsAreBase) === coverIndex,
        ))
      if (sharedCoverIndexes.length !== 1) continue
      const sharedCoverIndex = sharedCoverIndexes[0]
      const firstRoof = first.cells.find((cellIndex) =>
        this.coverIndex(cellIndex, rowsAreBase) !== sharedCoverIndex,
      )!
      const secondRoof = second.cells.find((cellIndex) =>
        this.coverIndex(cellIndex, rowsAreBase) !== sharedCoverIndex,
      )!
      const premiseCells = [...first.cells, ...second.cells]
      const eliminations = this.commonPeerEliminations(
        board,
        digit,
        firstRoof,
        secondRoof,
        premiseCells,
      )
      if (eliminations.length === 0) continue
      return {
        techniqueId: TECHNIQUE_IDS.skyscraper,
        difficulty: 'medium',
        premiseCells,
        eliminations,
        placement: null,
      }
    }
    return null
  }

  private candidateCells(
    board: LogicalBoard,
    index: number,
    digit: number,
    rowsAreBase: boolean,
  ): number[] {
    const cells = rowsAreBase
      ? this.topology.getRowCells(index)
      : this.topology.getColumnCells(index)
    return cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
  }

  private coverIndex(cellIndex: number, rowsAreBase: boolean): number {
    return rowsAreBase
      ? this.topology.getColumnIndex(cellIndex)
      : this.topology.getRowIndex(cellIndex)
  }

  private commonPeerEliminations(
    board: LogicalBoard,
    digit: number,
    firstRoof: number,
    secondRoof: number,
    premiseCells: readonly number[],
  ): CandidateChange[] {
    const premises = new Set(premiseCells)
    return [...this.peerSets[firstRoof]]
      .filter((cellIndex) =>
        !premises.has(cellIndex) &&
        this.peerSets[secondRoof].has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }
}