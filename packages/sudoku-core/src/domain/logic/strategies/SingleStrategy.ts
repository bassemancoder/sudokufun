import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class SingleStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    return this.findNakedSingle(board) ?? this.findHiddenSingle(board)
  }

  private findNakedSingle(board: LogicalBoard): LogicalStep | null {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const candidates = board.getCandidates(cellIndex)
      if (board.isEmpty(cellIndex) && candidates.size === 1) {
        const digit = [...candidates][0]
        return {
          techniqueId: TECHNIQUE_IDS.nakedSingle,
          difficulty: 'entry',
          premiseCells: this.topology.getPeers(cellIndex),
          eliminations: [],
          placement: { cellIndex, digit },
        }
      }
    }
    return null
  }

  private findHiddenSingle(board: LogicalBoard): LogicalStep | null {
    for (const house of this.topology.getHouses()) {
      for (const digit of SUDOKU.digits) {
        const cells = house.filter(
          (cellIndex) => board.isEmpty(cellIndex) && board.getCandidates(cellIndex).has(digit),
        )
        if (cells.length === 1) {
          return {
            techniqueId: TECHNIQUE_IDS.hiddenSingle,
            difficulty: 'easy',
            premiseCells: house,
            eliminations: [],
            placement: { cellIndex: cells[0], digit },
          }
        }
      }
    }
    return null
  }
}