import { SUDOKU } from '../../constants'
import { CandidateCalculator } from '../CandidateCalculator'
import { SudokuGrid } from '../SudokuGrid'
import { SudokuTopology } from '../SudokuTopology'
import type { CandidateChange, LogicalStep } from './LogicalStep'

const HOUSE_DIGIT_COUNT = SUDOKU.houseCount * SUDOKU.size

/** Row, column and box house index for every cell, laid out as three entries per cell. */
const CELL_HOUSES = ((): Uint8Array => {
  const topology = new SudokuTopology()
  const houses = new Uint8Array(SUDOKU.cellCount * 3)
  for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
    houses[cellIndex * 3] = topology.getRowIndex(cellIndex)
    houses[cellIndex * 3 + 1] = SUDOKU.size + topology.getColumnIndex(cellIndex)
    houses[cellIndex * 3 + 2] = SUDOKU.size * 2 + topology.getBoxIndex(cellIndex)
  }
  return houses
})()

export class LogicalBoard {
  private readonly values: number[]
  private readonly candidates: Set<number>[]
  private readonly topology: SudokuTopology
  private readonly houseDigitCandidateCounts: Int16Array
  private readonly houseDigitPlaced: Uint8Array
  private emptyCellCount: number
  private starvedCellCount: number
  private deadHouseDigitCount: number

  public constructor(
    source: SudokuGrid | LogicalBoard,
    calculator = new CandidateCalculator(),
    topology = new SudokuTopology(),
  ) {
    if (source instanceof LogicalBoard) {
      this.values = [...source.values]
      this.candidates = source.candidates.map((digits) => new Set(digits))
      this.topology = source.topology
      this.houseDigitCandidateCounts = source.houseDigitCandidateCounts.slice()
      this.houseDigitPlaced = source.houseDigitPlaced.slice()
      this.emptyCellCount = source.emptyCellCount
      this.starvedCellCount = source.starvedCellCount
      this.deadHouseDigitCount = source.deadHouseDigitCount
      return
    }
    this.values = [...source.getValues()]
    this.candidates = calculator.getAllCandidates(source).map((digits) => new Set(digits))
    this.topology = topology
    this.houseDigitCandidateCounts = new Int16Array(HOUSE_DIGIT_COUNT)
    this.houseDigitPlaced = new Uint8Array(HOUSE_DIGIT_COUNT)
    this.emptyCellCount = 0
    this.starvedCellCount = 0
    this.deadHouseDigitCount = 0
    this.indexInitialState()
  }

  public getValue(cellIndex: number): number {
    return this.values[cellIndex]
  }

  public getCandidates(cellIndex: number): ReadonlySet<number> {
    return this.candidates[cellIndex]
  }

  public isEmpty(cellIndex: number): boolean {
    return this.values[cellIndex] === SUDOKU.emptyCell
  }

  public isSolved(): boolean {
    return this.emptyCellCount === 0
  }

  public hasContradiction(): boolean {
    return this.starvedCellCount > 0 || this.deadHouseDigitCount > 0
  }

  public apply(step: LogicalStep): void {
    this.eliminate(step.eliminations)
    if (step.placement !== null) {
      this.place(step.placement)
    }
  }

  public eliminate(changes: readonly CandidateChange[]): void {
    for (const change of changes) {
      this.removeCandidate(change.cellIndex, change.digit)
    }
  }

  public toGrid(): SudokuGrid {
    return new SudokuGrid(this.values)
  }

  public clone(): LogicalBoard {
    return new LogicalBoard(this)
  }

  private place(placement: CandidateChange): void {
    const { cellIndex, digit } = placement
    if (this.values[cellIndex] === SUDOKU.emptyCell) {
      this.emptyCellCount -= 1
      if (this.candidates[cellIndex].size === 0) this.starvedCellCount -= 1
    }
    this.values[cellIndex] = digit
    for (const ownDigit of this.candidates[cellIndex]) {
      this.releaseHouseCandidate(cellIndex, ownDigit)
    }
    this.candidates[cellIndex].clear()
    for (let offset = 0; offset < 3; offset += 1) {
      this.markPlaced(CELL_HOUSES[cellIndex * 3 + offset], digit)
    }
    for (const peerIndex of this.topology.getPeers(cellIndex)) {
      this.removeCandidate(peerIndex, digit)
    }
  }

  private removeCandidate(cellIndex: number, digit: number): void {
    if (!this.candidates[cellIndex].delete(digit)) return
    if (
      this.candidates[cellIndex].size === 0 &&
      this.values[cellIndex] === SUDOKU.emptyCell
    ) this.starvedCellCount += 1
    this.releaseHouseCandidate(cellIndex, digit)
  }

  private releaseHouseCandidate(cellIndex: number, digit: number): void {
    for (let offset = 0; offset < 3; offset += 1) {
      const index = CELL_HOUSES[cellIndex * 3 + offset] * SUDOKU.size + digit - 1
      this.houseDigitCandidateCounts[index] -= 1
      if (
        this.houseDigitCandidateCounts[index] === 0 &&
        this.houseDigitPlaced[index] === 0
      ) this.deadHouseDigitCount += 1
    }
  }

  private markPlaced(houseIndex: number, digit: number): void {
    const index = houseIndex * SUDOKU.size + digit - 1
    if (this.houseDigitPlaced[index] === 1) return
    if (this.houseDigitCandidateCounts[index] === 0) this.deadHouseDigitCount -= 1
    this.houseDigitPlaced[index] = 1
  }

  private indexInitialState(): void {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const value = this.values[cellIndex]
      if (value === SUDOKU.emptyCell) {
        this.emptyCellCount += 1
        if (this.candidates[cellIndex].size === 0) this.starvedCellCount += 1
      }
      for (let offset = 0; offset < 3; offset += 1) {
        const houseIndex = CELL_HOUSES[cellIndex * 3 + offset]
        if (value !== SUDOKU.emptyCell) {
          this.houseDigitPlaced[houseIndex * SUDOKU.size + value - 1] = 1
        }
        for (const digit of this.candidates[cellIndex]) {
          this.houseDigitCandidateCounts[houseIndex * SUDOKU.size + digit - 1] += 1
        }
      }
    }
    for (let index = 0; index < HOUSE_DIGIT_COUNT; index += 1) {
      if (
        this.houseDigitPlaced[index] === 0 &&
        this.houseDigitCandidateCounts[index] === 0
      ) this.deadHouseDigitCount += 1
    }
  }
}