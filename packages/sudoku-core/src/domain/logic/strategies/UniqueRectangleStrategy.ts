import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class UniqueRectangleStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.topology = topology
    this.combinations = combinations
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const [firstRow, secondRow] of this.combinations.build(
      Array.from({ length: SUDOKU.size }, (_, index) => index),
      2,
    )) {
      for (const [firstColumn, secondColumn] of this.combinations.build(
        Array.from({ length: SUDOKU.size }, (_, index) => index),
        2,
      )) {
        const cells = [
          firstRow * SUDOKU.size + firstColumn,
          firstRow * SUDOKU.size + secondColumn,
          secondRow * SUDOKU.size + firstColumn,
          secondRow * SUDOKU.size + secondColumn,
        ]
        if (new Set(cells.map((cell) => this.topology.getBoxIndex(cell))).size !== 2) continue
        const step = this.findTypeOne(board, cells)
        if (step !== null) return step
      }
    }
    return null
  }

  private findTypeOne(board: LogicalBoard, cells: readonly number[]): LogicalStep | null {
    for (const targetCell of cells) {
      const floorCells = cells.filter((cell) => cell !== targetCell)
      if (floorCells.some((cell) => board.getCandidates(cell).size !== 2)) continue
      const pair = [...board.getCandidates(floorCells[0])]
      if (!floorCells.every((cell) => this.sameCandidates(board, cell, pair))) continue
      const targetCandidates = board.getCandidates(targetCell)
      if (targetCandidates.size <= 2 || !pair.every((digit) => targetCandidates.has(digit))) continue
      return {
        techniqueId: TECHNIQUE_IDS.uniqueRectangle,
        difficulty: 'hard',
        premiseCells: cells,
        eliminations: pair.map((digit) => ({ cellIndex: targetCell, digit })),
        placement: null,
      }
    }
    return null
  }

  private sameCandidates(
    board: LogicalBoard,
    cellIndex: number,
    expected: readonly number[],
  ): boolean {
    const candidates = board.getCandidates(cellIndex)
    return candidates.size === expected.length && expected.every((digit) => candidates.has(digit))
  }
}