import { SUDOKU } from '../constants'
import { SudokuGrid } from './SudokuGrid'
import { SudokuTopology } from './SudokuTopology'

const ALL_DIGITS_MASK = (1 << SUDOKU.size) - 1

export class CandidateCalculator {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    this.topology = topology
  }

  public getCandidates(grid: SudokuGrid, cellIndex: number): ReadonlySet<number> {
    return toDigitSet(this.getCandidateMask(grid, cellIndex))
  }

  public getAllCandidates(grid: SudokuGrid): readonly ReadonlySet<number>[] {
    const candidates: ReadonlySet<number>[] = new Array<ReadonlySet<number>>(SUDOKU.cellCount)
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      candidates[cellIndex] = this.getCandidates(grid, cellIndex)
    }
    return candidates
  }

  /** Bit `n - 1` is set when digit `n` is still available for the cell. */
  public getCandidateMask(grid: SudokuGrid, cellIndex: number): number {
    if (grid.getValue(cellIndex) !== SUDOKU.emptyCell) return 0
    const peers = this.topology.getPeers(cellIndex)
    let mask = ALL_DIGITS_MASK
    for (let index = 0; index < peers.length; index += 1) {
      const value = grid.getValue(peers[index])
      if (value !== SUDOKU.emptyCell) mask &= ~(1 << (value - 1))
    }
    return mask
  }
}

function toDigitSet(mask: number): Set<number> {
  const digits = new Set<number>()
  let remaining = mask
  while (remaining !== 0) {
    const lowestBit = remaining & -remaining
    digits.add(31 - Math.clz32(lowestBit) + 1)
    remaining ^= lowestBit
  }
  return digits
}