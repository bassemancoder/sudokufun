import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class FireworksStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (let intersection = 0; intersection < SUDOKU.cellCount; intersection += 1) {
      if (!board.isEmpty(intersection) || board.getCandidates(intersection).size < 3) continue
      const boxIndex = this.topology.getBoxIndex(intersection)
      const rowOutsideBox = this.topology.getRowCells(this.topology.getRowIndex(intersection))
        .filter((cellIndex) => this.topology.getBoxIndex(cellIndex) !== boxIndex)
      const columnOutsideBox = this.topology.getColumnCells(this.topology.getColumnIndex(intersection))
        .filter((cellIndex) => this.topology.getBoxIndex(cellIndex) !== boxIndex)
      for (const digits of this.combinations([...board.getCandidates(intersection)], 3)) {
        const rowWings = this.uniqueWingCells(board, rowOutsideBox, digits)
        const columnWings = this.uniqueWingCells(board, columnOutsideBox, digits)
        if (rowWings === null || columnWings === null || rowWings.length !== 1 || columnWings.length !== 1) continue
        const patternCells = [intersection, rowWings[0], columnWings[0]]
        const digitSet = new Set(digits)
        const eliminations = patternCells.flatMap((cellIndex) =>
          [...board.getCandidates(cellIndex)]
            .filter((digit) => !digitSet.has(digit))
            .map((digit) => ({ cellIndex, digit })),
        )
        if (eliminations.length === 0) continue
        return {
          techniqueId: TECHNIQUE_IDS.fireworks,
          difficulty: 'expert',
          premiseCells: patternCells,
          eliminations,
          placement: null,
        }
      }
    }
    return null
  }

  private uniqueWingCells(
    board: LogicalBoard,
    cells: readonly number[],
    digits: readonly number[],
  ): number[] | null {
    const wings = new Set<number>()
    for (const digit of digits) {
      const instances = cells.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
      if (instances.length > 1) return null
      instances.forEach((cellIndex) => wings.add(cellIndex))
    }
    return [...wings]
  }

  private combinations(values: readonly number[], size: number): number[][] {
    const results: number[][] = []
    const visit = (start: number, selected: number[]): void => {
      if (selected.length === size) {
        results.push([...selected])
        return
      }
      for (let index = start; index < values.length; index += 1) {
        selected.push(values[index])
        visit(index + 1, selected)
        selected.pop()
      }
    }
    visit(0, [])
    return results
  }
}
