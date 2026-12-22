import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class TwoStringKiteStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      const rowStrings = this.conjugateStrings(board, digit, true)
      const columnStrings = this.conjugateStrings(board, digit, false)
      for (const rowString of rowStrings) {
        for (const columnString of columnStrings) {
          for (const rowConnector of rowString) {
            for (const columnConnector of columnString) {
              if (
                rowConnector === columnConnector ||
                this.topology.getBoxIndex(rowConnector) !==
                  this.topology.getBoxIndex(columnConnector)
              ) continue
              const rowRoof = rowString.find((cellIndex) => cellIndex !== rowConnector)!
              const columnRoof = columnString.find((cellIndex) => cellIndex !== columnConnector)!
              const premiseCells = [...rowString, ...columnString]
              const premises = new Set(premiseCells)
              const eliminations = [...this.peerSets[rowRoof]]
                .filter((cellIndex) =>
                  !premises.has(cellIndex) &&
                  this.peerSets[columnRoof].has(cellIndex) &&
                  board.getCandidates(cellIndex).has(digit),
                )
                .map((cellIndex) => ({ cellIndex, digit }))
              if (eliminations.length === 0) continue
              return {
                techniqueId: TECHNIQUE_IDS.twoStringKite,
                difficulty: 'medium',
                premiseCells: [...new Set(premiseCells)],
                eliminations,
                placement: null,
              }
            }
          }
        }
      }
    }
    return null
  }

  private conjugateStrings(
    board: LogicalBoard,
    digit: number,
    rows: boolean,
  ): number[][] {
    return Array.from({ length: SUDOKU.size }, (_, index) => {
      const cells = rows
        ? this.topology.getRowCells(index)
        : this.topology.getColumnCells(index)
      return cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
    }).filter((cells) => cells.length === 2)
  }
}