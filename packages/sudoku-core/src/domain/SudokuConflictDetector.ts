import { SUDOKU } from '../constants'
import { SudokuGrid } from './SudokuGrid'
import { SudokuTopology } from './SudokuTopology'

export class SudokuConflictDetector {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    this.topology = topology
  }

  public getConflictCells(grid: SudokuGrid): ReadonlySet<number> {
    const conflicts = new Set<number>()

    for (const house of this.topology.getHouses()) {
      for (const digit of SUDOKU.digits) {
        const matchingCells = house.filter((cellIndex) => grid.getValue(cellIndex) === digit)
        if (matchingCells.length > 1) {
          matchingCells.forEach((cellIndex) => conflicts.add(cellIndex))
        }
      }
    }

    return conflicts
  }
}