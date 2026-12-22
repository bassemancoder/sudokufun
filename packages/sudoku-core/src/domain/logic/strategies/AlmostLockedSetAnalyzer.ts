import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'

export interface AlmostLockedSet {
  readonly cells: readonly number[]
  readonly candidates: ReadonlySet<number>
}

export class AlmostLockedSetAnalyzer {
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(topology = new SudokuTopology()) {
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): AlmostLockedSet[] {
    const byCells = new Map<string, AlmostLockedSet>()
    for (const house of this.topology.getHouses()) {
      const cells = house.filter((cellIndex) =>
        board.isEmpty(cellIndex) && board.getCandidates(cellIndex).size > 1,
      )
      const combinationCount = 1 << cells.length
      for (let mask = 1; mask < combinationCount; mask += 1) {
        const selected = cells.filter((_, index) => (mask & (1 << index)) !== 0)
        const candidates = new Set(selected.flatMap((cellIndex) => [
          ...board.getCandidates(cellIndex),
        ]))
        if (candidates.size !== selected.length + 1) continue
        const key = selected.join(',')
        if (!byCells.has(key)) byCells.set(key, { cells: selected, candidates })
      }
    }
    return [...byCells.values()]
  }

  public restrictedCommonCandidates(
    first: AlmostLockedSet,
    second: AlmostLockedSet,
    board: LogicalBoard,
  ): number[] {
    return [...first.candidates].filter((digit) =>
      second.candidates.has(digit) &&
      this.instances(first, board, digit).every((firstCell) =>
        this.instances(second, board, digit).every((secondCell) =>
          this.sees(firstCell, secondCell),
        ),
      ) &&
      !first.cells.some((cellIndex) =>
        second.cells.includes(cellIndex) && board.getCandidates(cellIndex).has(digit),
      ),
    )
  }

  public instances(set: AlmostLockedSet, board: LogicalBoard, digit: number): number[] {
    return set.cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
  }

  public sees(first: number, second: number): boolean {
    return this.peerSets[first].has(second)
  }
}