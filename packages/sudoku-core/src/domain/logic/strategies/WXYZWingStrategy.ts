import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class WXYZWingStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(this.topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const eligibleCells = Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
      .filter((cellIndex) => {
        const size = board.getCandidates(cellIndex).size
        return board.isEmpty(cellIndex) && size >= 2 && size <= 4
      })
    const candidateMasks = eligibleCells.map((cellIndex) =>
      this.toCandidateMask(board.getCandidates(cellIndex)),
    )
    return this.searchCombinations(board, eligibleCells, candidateMasks, 0, [], 0)
  }

  private searchCombinations(
    board: LogicalBoard,
    eligibleCells: readonly number[],
    candidateMasks: readonly number[],
    startIndex: number,
    cells: readonly number[],
    unionMask: number,
  ): LogicalStep | null {
    if (cells.length === 4) return this.createStep(board, cells, unionMask)
    const remaining = 4 - cells.length
    for (let index = startIndex; index <= eligibleCells.length - remaining; index += 1) {
      const nextMask = unionMask | candidateMasks[index]
      if (this.countBits(nextMask) > 4) continue
      const found = this.searchCombinations(
        board,
        eligibleCells,
        candidateMasks,
        index + 1,
        [...cells, eligibleCells[index]],
        nextMask,
      )
      if (found !== null) return found
    }
    return null
  }

  private createStep(
    board: LogicalBoard,
    cells: readonly number[],
    unionMask: number,
  ): LogicalStep | null {
    if (this.countBits(unionMask) !== 4) return null
    const digits = SUDOKU.digits.filter((digit) => (unionMask & (1 << digit)) !== 0)
    const nonRestricted = digits.filter((digit) =>
      !this.isRestrictedCandidate(board, cells, digit),
    )
    if (nonRestricted.length !== 1) return null
    const digit = nonRestricted[0]
    const eliminations = this.getEliminations(board, cells, digit)
    if (eliminations.length === 0) return null
    return {
      techniqueId: TECHNIQUE_IDS.wxyzWing,
      difficulty: 'hard',
      premiseCells: cells,
      eliminations,
      placement: null,
    }
  }

  private isRestrictedCandidate(
    board: LogicalBoard,
    cells: readonly number[],
    digit: number,
  ): boolean {
    const occurrences = cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
    return occurrences.length >= 2 && occurrences.every((cellIndex, index) =>
      occurrences.slice(index + 1).every((otherCell) =>
        this.peerSets[cellIndex].has(otherCell),
      ),
    )
  }

  private getEliminations(
    board: LogicalBoard,
    cells: readonly number[],
    digit: number,
  ): CandidateChange[] {
    const occurrences = cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
    const premiseSet = new Set(cells)
    if (occurrences.length < 2) return []
    return Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
      .filter((cellIndex) =>
        !premiseSet.has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit) &&
        occurrences.every((occurrence) => this.peerSets[occurrence].has(cellIndex)),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private toCandidateMask(candidates: ReadonlySet<number>): number {
    let mask = 0
    candidates.forEach((digit) => { mask |= 1 << digit })
    return mask
  }

  private countBits(mask: number): number {
    let count = 0
    let remaining = mask
    while (remaining !== 0) {
      remaining &= remaining - 1
      count += 1
    }
    return count
  }
}