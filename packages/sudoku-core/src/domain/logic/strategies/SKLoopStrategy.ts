import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface LoopGeometry {
  readonly arms: readonly (readonly number[])[]
  readonly houses: readonly (readonly number[])[]
}

export class SKLoopStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (let firstRow = 0; firstRow < SUDOKU.size; firstRow += 1) {
      for (let secondRow = firstRow + 1; secondRow < SUDOKU.size; secondRow += 1) {
        if (Math.floor(firstRow / SUDOKU.boxSize) === Math.floor(secondRow / SUDOKU.boxSize)) continue
        for (let firstColumn = 0; firstColumn < SUDOKU.size; firstColumn += 1) {
          for (let secondColumn = firstColumn + 1; secondColumn < SUDOKU.size; secondColumn += 1) {
            if (Math.floor(firstColumn / SUDOKU.boxSize) === Math.floor(secondColumn / SUDOKU.boxSize)) continue
            const corners = [
              this.cell(firstRow, firstColumn),
              this.cell(firstRow, secondColumn),
              this.cell(secondRow, secondColumn),
              this.cell(secondRow, firstColumn),
            ]
            if (corners.some((cellIndex) => board.isEmpty(cellIndex))) continue
            const geometry = this.createGeometry(firstRow, secondRow, firstColumn, secondColumn)
            if (geometry.arms.some((arm) => arm.some((cellIndex) => !board.isEmpty(cellIndex)))) continue
            const step = this.createStep(board, geometry)
            if (step !== null) return step
          }
        }
      }
    }
    return null
  }

  private createStep(board: LogicalBoard, geometry: LoopGeometry): LogicalStep | null {
    const armCandidates = geometry.arms.map((arm) => this.unionCandidates(board, arm))
    const linkOptions = geometry.arms.map((_, index) => {
      const nextIndex = (index + 1) % geometry.arms.length
      const commonDigits = [...armCandidates[index]].filter((digit) => armCandidates[nextIndex].has(digit))
      return this.combinations(commonDigits, 2)
        .map((digits) => new Set(digits))
        .filter((link) =>
          this.canFill(board, geometry.arms[index], link) &&
          this.canFill(board, geometry.arms[nextIndex], link),
        )
    })
    if (linkOptions.some((options) => options.length === 0)) return null
    const links = this.selectLinks(linkOptions)
    if (links === null) return null
    for (let armIndex = 0; armIndex < geometry.arms.length; armIndex += 1) {
      const allowed = new Set([
        ...links[(armIndex + links.length - 1) % links.length],
        ...links[armIndex],
      ])
      if (
        armCandidates[armIndex].size !== allowed.size ||
        [...armCandidates[armIndex]].some((digit) => !allowed.has(digit))
      ) return null
    }

    const changes = new Map<string, CandidateChange>()
    for (let linkIndex = 0; linkIndex < links.length; linkIndex += 1) {
      const nextIndex = (linkIndex + 1) % links.length
      const protectedCells = new Set([...geometry.arms[linkIndex], ...geometry.arms[nextIndex]])
      this.collectEliminations(board, geometry.houses[linkIndex], protectedCells, links[linkIndex], changes)
    }
    if (changes.size === 0) return null
    return {
      techniqueId: TECHNIQUE_IDS.skLoop,
      difficulty: 'master',
      premiseCells: [...new Set(geometry.arms.flat())],
      eliminations: [...changes.values()],
      placement: null,
      chainDepth: links.length,
    }
  }

  private selectLinks(
    options: readonly (readonly ReadonlySet<number>[])[],
    selected: readonly ReadonlySet<number>[] = [],
  ): readonly ReadonlySet<number>[] | null {
    if (selected.length === options.length) {
      return this.areDisjoint(selected[0], selected.at(-1)!) ? selected : null
    }
    for (const option of options[selected.length]) {
      if (selected.length > 0 && !this.areDisjoint(selected.at(-1)!, option)) continue
      const result = this.selectLinks(options, [...selected, option])
      if (result !== null) return result
    }
    return null
  }

  private createGeometry(
    firstRow: number,
    secondRow: number,
    firstColumn: number,
    secondColumn: number,
  ): LoopGeometry {
    const topLeftHorizontal = this.rowArm(firstRow, firstColumn)
    const topRightHorizontal = this.rowArm(firstRow, secondColumn)
    const topRightVertical = this.columnArm(firstRow, secondColumn)
    const bottomRightVertical = this.columnArm(secondRow, secondColumn)
    const bottomRightHorizontal = this.rowArm(secondRow, secondColumn)
    const bottomLeftHorizontal = this.rowArm(secondRow, firstColumn)
    const bottomLeftVertical = this.columnArm(secondRow, firstColumn)
    const topLeftVertical = this.columnArm(firstRow, firstColumn)
    const arms = [
      topLeftHorizontal,
      topRightHorizontal,
      topRightVertical,
      bottomRightVertical,
      bottomRightHorizontal,
      bottomLeftHorizontal,
      bottomLeftVertical,
      topLeftVertical,
    ]
    const houses = [
      this.topology.getRowCells(firstRow),
      this.topology.getBoxCells(this.topology.getBoxIndex(this.cell(firstRow, secondColumn))),
      this.topology.getColumnCells(secondColumn),
      this.topology.getBoxCells(this.topology.getBoxIndex(this.cell(secondRow, secondColumn))),
      this.topology.getRowCells(secondRow),
      this.topology.getBoxCells(this.topology.getBoxIndex(this.cell(secondRow, firstColumn))),
      this.topology.getColumnCells(firstColumn),
      this.topology.getBoxCells(this.topology.getBoxIndex(this.cell(firstRow, firstColumn))),
    ]
    return { arms, houses }
  }

  private rowArm(row: number, cornerColumn: number): number[] {
    const boxStart = Math.floor(cornerColumn / SUDOKU.boxSize) * SUDOKU.boxSize
    return Array.from({ length: SUDOKU.boxSize }, (_, offset) => this.cell(row, boxStart + offset))
      .filter((cellIndex) => this.topology.getColumnIndex(cellIndex) !== cornerColumn)
  }

  private columnArm(cornerRow: number, column: number): number[] {
    const boxStart = Math.floor(cornerRow / SUDOKU.boxSize) * SUDOKU.boxSize
    return Array.from({ length: SUDOKU.boxSize }, (_, offset) => this.cell(boxStart + offset, column))
      .filter((cellIndex) => this.topology.getRowIndex(cellIndex) !== cornerRow)
  }

  private canFill(
    board: LogicalBoard,
    arm: readonly number[],
    digits: ReadonlySet<number>,
  ): boolean {
    const [firstDigit, secondDigit] = [...digits]
    return (board.getCandidates(arm[0]).has(firstDigit) && board.getCandidates(arm[1]).has(secondDigit)) ||
      (board.getCandidates(arm[0]).has(secondDigit) && board.getCandidates(arm[1]).has(firstDigit))
  }

  private areDisjoint(first: ReadonlySet<number>, second: ReadonlySet<number>): boolean {
    return [...first].every((digit) => !second.has(digit))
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

  private unionCandidates(board: LogicalBoard, cells: readonly number[]): Set<number> {
    return new Set(cells.flatMap((cellIndex) => [...board.getCandidates(cellIndex)]))
  }

  private collectEliminations(
    board: LogicalBoard,
    cells: readonly number[],
    protectedCells: ReadonlySet<number>,
    digits: ReadonlySet<number>,
    changes: Map<string, CandidateChange>,
  ): void {
    for (const cellIndex of cells) {
      if (protectedCells.has(cellIndex)) continue
      for (const digit of digits) {
        if (board.getCandidates(cellIndex).has(digit)) {
          changes.set(`${cellIndex}:${digit}`, { cellIndex, digit })
        }
      }
    }
  }

  private cell(row: number, column: number): number {
    return row * SUDOKU.size + column
  }
}
