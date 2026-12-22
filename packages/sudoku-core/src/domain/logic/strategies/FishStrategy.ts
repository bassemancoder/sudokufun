import { SUDOKU, type Difficulty } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS, type TechniqueId } from '../TechniqueRegistry'

export class FishStrategy extends LogicalStrategy {
  private readonly size: number
  private readonly difficulty: Difficulty
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    size: number,
    difficulty: Difficulty,
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.size = size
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
      .filter((baseIndex) => {
        const count = this.getCoverIndexes(board, baseIndex, digit, rowsAreBase).length
        return count >= 2 && count <= this.size
      })

    for (const selectedBases of this.combinations.build(baseIndexes, this.size)) {
      const coverIndexes = new Set(
        selectedBases.flatMap((baseIndex) =>
          this.getCoverIndexes(board, baseIndex, digit, rowsAreBase),
        ),
      )
      if (coverIndexes.size !== this.size) continue
      const eliminations = this.collectEliminations(
        board,
        selectedBases,
        coverIndexes,
        digit,
        rowsAreBase,
      )
      if (eliminations.length === 0) continue
      return this.createStep(board, selectedBases, digit, rowsAreBase, eliminations)
    }
    return null
  }

  private getCoverIndexes(
    board: LogicalBoard,
    baseIndex: number,
    digit: number,
    rowsAreBase: boolean,
  ): number[] {
    const cells = rowsAreBase
      ? this.topology.getRowCells(baseIndex)
      : this.topology.getColumnCells(baseIndex)
    return cells
      .filter((cellIndex) => board.isEmpty(cellIndex) && board.getCandidates(cellIndex).has(digit))
      .map((cellIndex) => rowsAreBase
        ? this.topology.getColumnIndex(cellIndex)
        : this.topology.getRowIndex(cellIndex))
  }

  private collectEliminations(
    board: LogicalBoard,
    selectedBases: readonly number[],
    coverIndexes: ReadonlySet<number>,
    digit: number,
    rowsAreBase: boolean,
  ): CandidateChange[] {
    const baseSet = new Set(selectedBases)
    const eliminations: CandidateChange[] = []
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const baseIndex = rowsAreBase
        ? this.topology.getRowIndex(cellIndex)
        : this.topology.getColumnIndex(cellIndex)
      const coverIndex = rowsAreBase
        ? this.topology.getColumnIndex(cellIndex)
        : this.topology.getRowIndex(cellIndex)
      if (
        !baseSet.has(baseIndex) &&
        coverIndexes.has(coverIndex) &&
        board.getCandidates(cellIndex).has(digit)
      ) {
        eliminations.push({ cellIndex, digit })
      }
    }
    return eliminations
  }

  private createStep(
    board: LogicalBoard,
    selectedBases: readonly number[],
    digit: number,
    rowsAreBase: boolean,
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    const premiseCells = selectedBases.flatMap((baseIndex) => {
      const cells = rowsAreBase
        ? this.topology.getRowCells(baseIndex)
        : this.topology.getColumnCells(baseIndex)
      return cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
    })
    return {
      techniqueId: this.getTechniqueId(),
      difficulty: this.difficulty,
      premiseCells,
      eliminations,
      placement: null,
    }
  }

  private getTechniqueId(): TechniqueId {
    const ids: Readonly<Record<number, TechniqueId>> = {
      2: TECHNIQUE_IDS.xWing,
      3: TECHNIQUE_IDS.swordfish,
      4: TECHNIQUE_IDS.jellyfish,
    }
    const id = ids[this.size]
    if (id === undefined) throw new Error(`Unsupported fish size: ${this.size}`)
    return id
  }
}