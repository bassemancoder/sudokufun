import { SUDOKU, type Difficulty } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS, type TechniqueId } from '../TechniqueRegistry'

interface FishPattern {
  readonly baseIndexes: readonly number[]
  readonly coverIndexes: readonly number[]
  readonly finCells: readonly number[]
  readonly finBaseIndex: number
}

export class FinnedFishStrategy extends LogicalStrategy {
  private readonly size: number
  private readonly sashimi: boolean
  private readonly difficulty: Difficulty
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    size: number,
    sashimi: boolean,
    difficulty: Difficulty,
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.size = size
    this.sashimi = sashimi
    this.difficulty = difficulty
    this.topology = topology
    this.combinations = combinations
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
    const baseIndexes = Array.from({ length: SUDOKU.size }, (_, index) => index)
      .filter((baseIndex) => this.getCandidateCells(board, baseIndex, digit, rowsAreBase).length >= 2)
    for (const selectedBases of this.combinations.build(baseIndexes, this.size)) {
      const candidateCells = selectedBases.flatMap((baseIndex) =>
        this.getCandidateCells(board, baseIndex, digit, rowsAreBase),
      )
      const allCoverIndexes = [...new Set(candidateCells.map((cellIndex) =>
        this.getCoverIndex(cellIndex, rowsAreBase),
      ))]
      if (allCoverIndexes.length <= this.size) continue
      for (const selectedCovers of this.combinations.build(allCoverIndexes, this.size)) {
        const pattern = this.buildPattern(
          candidateCells,
          selectedBases,
          selectedCovers,
          rowsAreBase,
        )
        if (pattern === null) continue
        const eliminations = this.getEliminations(board, pattern, digit, rowsAreBase)
        if (eliminations.length === 0) continue
        return this.createStep(board, pattern, digit, rowsAreBase, eliminations)
      }
    }
    return null
  }

  private buildPattern(
    candidateCells: readonly number[],
    baseIndexes: readonly number[],
    coverIndexes: readonly number[],
    rowsAreBase: boolean,
  ): FishPattern | null {
    const coverSet = new Set(coverIndexes)
    const finCells = candidateCells.filter(
      (cellIndex) => !coverSet.has(this.getCoverIndex(cellIndex, rowsAreBase)),
    )
    if (finCells.length === 0) return null
    const finBases = new Set(finCells.map((cellIndex) => this.getBaseIndex(cellIndex, rowsAreBase)))
    const finBoxes = new Set(finCells.map((cellIndex) => this.topology.getBoxIndex(cellIndex)))
    if (finBases.size !== 1 || finBoxes.size !== 1) return null
    const coreCounts = baseIndexes.map((baseIndex) => candidateCells.filter((cellIndex) =>
      this.getBaseIndex(cellIndex, rowsAreBase) === baseIndex &&
      coverSet.has(this.getCoverIndex(cellIndex, rowsAreBase)),
    ).length)
    if (coreCounts.some((count) => count === 0)) return null
    const hasIncompleteBase = coreCounts.some((count) => count === 1)
    if (hasIncompleteBase !== this.sashimi) return null
    return {
      baseIndexes,
      coverIndexes,
      finCells,
      finBaseIndex: [...finBases][0],
    }
  }

  private getEliminations(
    board: LogicalBoard,
    pattern: FishPattern,
    digit: number,
    rowsAreBase: boolean,
  ): CandidateChange[] {
    const finBox = this.topology.getBoxIndex(pattern.finCells[0])
    const baseSet = new Set(pattern.baseIndexes)
    const eligibleCovers = pattern.coverIndexes.filter((coverIndex) => {
      const intersectionCell = rowsAreBase
        ? pattern.finBaseIndex * SUDOKU.size + coverIndex
        : coverIndex * SUDOKU.size + pattern.finBaseIndex
      return this.topology.getBoxIndex(intersectionCell) === finBox
    })
    return this.topology.getBoxCells(finBox)
      .filter((cellIndex) =>
        !baseSet.has(this.getBaseIndex(cellIndex, rowsAreBase)) &&
        eligibleCovers.includes(this.getCoverIndex(cellIndex, rowsAreBase)) &&
        board.getCandidates(cellIndex).has(digit),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private createStep(
    board: LogicalBoard,
    pattern: FishPattern,
    digit: number,
    rowsAreBase: boolean,
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    const premiseCells = pattern.baseIndexes.flatMap((baseIndex) =>
      this.getCandidateCells(board, baseIndex, digit, rowsAreBase),
    )
    return {
      techniqueId: this.getTechniqueId(),
      difficulty: this.difficulty,
      premiseCells,
      eliminations,
      placement: null,
    }
  }

  private getCandidateCells(
    board: LogicalBoard,
    baseIndex: number,
    digit: number,
    rowsAreBase: boolean,
  ): number[] {
    const cells = rowsAreBase
      ? this.topology.getRowCells(baseIndex)
      : this.topology.getColumnCells(baseIndex)
    return cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
  }

  private getBaseIndex(cellIndex: number, rowsAreBase: boolean): number {
    return rowsAreBase
      ? this.topology.getRowIndex(cellIndex)
      : this.topology.getColumnIndex(cellIndex)
  }

  private getCoverIndex(cellIndex: number, rowsAreBase: boolean): number {
    return rowsAreBase
      ? this.topology.getColumnIndex(cellIndex)
      : this.topology.getRowIndex(cellIndex)
  }

  private getTechniqueId(): TechniqueId {
    if (this.size === 2) {
      return this.sashimi ? TECHNIQUE_IDS.sashimiXWing : TECHNIQUE_IDS.finnedXWing
    }
    if (this.size === 3) {
      return this.sashimi ? TECHNIQUE_IDS.sashimiSwordfish : TECHNIQUE_IDS.finnedSwordfish
    }
    return this.sashimi ? TECHNIQUE_IDS.sashimiJellyfish : TECHNIQUE_IDS.finnedJellyfish
  }
}