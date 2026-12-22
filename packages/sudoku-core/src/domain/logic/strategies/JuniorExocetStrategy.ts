import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface ExocetGeometry {
  readonly baseCells: readonly number[]
  readonly targetCells: readonly number[]
  readonly companionCells: readonly number[]
  readonly crossLines: readonly number[]
  readonly baseBandOrStack: number
  readonly horizontal: boolean
}

export class JuniorExocetStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (let boxIndex = 0; boxIndex < SUDOKU.size; boxIndex += 1) {
      for (const horizontal of [true, false]) {
        const step = this.findInBox(board, boxIndex, horizontal)
        if (step !== null) return step
      }
    }
    return null
  }

  private findInBox(
    board: LogicalBoard,
    boxIndex: number,
    horizontal: boolean,
  ): LogicalStep | null {
    const bandOrStack = horizontal
      ? Math.floor(boxIndex / SUDOKU.boxSize)
      : boxIndex % SUDOKU.boxSize
    const boxPosition = horizontal ? boxIndex % SUDOKU.boxSize : Math.floor(boxIndex / SUDOKU.boxSize)
    const otherBoxPositions = Array.from({ length: SUDOKU.boxSize }, (_, index) => index)
      .filter((index) => index !== boxPosition)
    const lineStart = bandOrStack * SUDOKU.boxSize

    for (let localLine = 0; localLine < SUDOKU.boxSize; localLine += 1) {
      const baseLine = lineStart + localLine
      const miniLine = this.getMiniLine(boxIndex, baseLine, horizontal)
      for (const baseCells of this.combinations(miniLine, 2)) {
        const baseDigits = new Set(baseCells.flatMap((cellIndex) => [...board.getCandidates(cellIndex)]))
        if (
          baseCells.some((cellIndex) => !board.isEmpty(cellIndex)) ||
          (baseDigits.size !== 3 && baseDigits.size !== 4)
        ) continue
        const omittedBaseCell = miniLine.find((cellIndex) => !baseCells.includes(cellIndex))!
        const targetLines = Array.from({ length: SUDOKU.boxSize }, (_, offset) => lineStart + offset)
          .filter((line) => line !== baseLine)
        for (const assignedTargetLines of [targetLines, [...targetLines].reverse()]) {
          const targetOptions = otherBoxPositions.map((otherPosition, index) => {
            const targetBox = horizontal
              ? bandOrStack * SUDOKU.boxSize + otherPosition
              : otherPosition * SUDOKU.boxSize + bandOrStack
            return this.getMiniLine(targetBox, assignedTargetLines[index], horizontal)
              .filter((cellIndex) => this.containsAll(board.getCandidates(cellIndex), baseDigits))
          })
          for (const firstTarget of targetOptions[0]) {
            for (const secondTarget of targetOptions[1]) {
              const geometry = this.createGeometry(
                baseCells,
                [firstTarget, secondTarget],
                assignedTargetLines,
                omittedBaseCell,
                bandOrStack,
                horizontal,
              )
              if (!this.companionsExcludeBaseDigits(board, geometry.companionCells, baseDigits)) continue
              if (!this.hasValidCoverLines(board, geometry, baseDigits)) continue
              const eliminations = geometry.targetCells.flatMap((cellIndex) =>
                [...board.getCandidates(cellIndex)]
                  .filter((digit) => !baseDigits.has(digit))
                  .map((digit) => ({ cellIndex, digit })),
              )
              if (eliminations.length > 0) return this.createStep(geometry, eliminations)
            }
          }
        }
      }
    }
    return null
  }

  private createGeometry(
    baseCells: readonly number[],
    targetCells: readonly number[],
    targetLines: readonly number[],
    omittedBaseCell: number,
    baseBandOrStack: number,
    horizontal: boolean,
  ): ExocetGeometry {
    const firstCrossLine = this.getCrossLine(targetCells[0], horizontal)
    const secondCrossLine = this.getCrossLine(targetCells[1], horizontal)
    const omittedCrossLine = this.getCrossLine(omittedBaseCell, horizontal)
    return {
      baseCells,
      targetCells,
      companionCells: [
        this.cellAt(targetLines[1], firstCrossLine, horizontal),
        this.cellAt(targetLines[0], secondCrossLine, horizontal),
      ],
      crossLines: [omittedCrossLine, firstCrossLine, secondCrossLine],
      baseBandOrStack,
      horizontal,
    }
  }

  private hasValidCoverLines(
    board: LogicalBoard,
    geometry: ExocetGeometry,
    baseDigits: ReadonlySet<number>,
  ): boolean {
    const sCells = this.getSCells(geometry)
    const coverLines = [
      ...Array.from({ length: SUDOKU.size }, (_, line) => line)
        .filter((line) => Math.floor(line / SUDOKU.boxSize) !== geometry.baseBandOrStack)
        .map((line) => geometry.horizontal
          ? this.topology.getRowCells(line)
          : this.topology.getColumnCells(line)),
      ...geometry.crossLines.map((line) => geometry.horizontal
        ? this.topology.getColumnCells(line)
        : this.topology.getRowCells(line)),
    ]
    return [...baseDigits].every((digit) => {
      const occurrences = sCells.filter((cellIndex) =>
        board.getValue(cellIndex) === digit || board.getCandidates(cellIndex).has(digit),
      )
      return this.combinations(coverLines, 1).some((lines) => this.covers(lines, occurrences)) ||
        this.combinations(coverLines, 2).some((lines) => this.covers(lines, occurrences))
    })
  }

  private getSCells(geometry: ExocetGeometry): number[] {
    const cells: number[] = []
    for (const crossLine of geometry.crossLines) {
      const house = geometry.horizontal
        ? this.topology.getColumnCells(crossLine)
        : this.topology.getRowCells(crossLine)
      cells.push(...house.filter((cellIndex) => {
        const line = geometry.horizontal
          ? this.topology.getRowIndex(cellIndex)
          : this.topology.getColumnIndex(cellIndex)
        return Math.floor(line / SUDOKU.boxSize) !== geometry.baseBandOrStack
      }))
    }
    return [...new Set(cells)]
  }

  private covers(lines: readonly (readonly number[])[], cells: readonly number[]): boolean {
    const covered = new Set(lines.flat())
    return cells.every((cellIndex) => covered.has(cellIndex))
  }

  private companionsExcludeBaseDigits(
    board: LogicalBoard,
    companions: readonly number[],
    baseDigits: ReadonlySet<number>,
  ): boolean {
    return companions.every((cellIndex) => {
      const value = board.getValue(cellIndex)
      if (value !== SUDOKU.emptyCell) return !baseDigits.has(value)
      return [...board.getCandidates(cellIndex)].every((digit) => !baseDigits.has(digit))
    })
  }

  private createStep(
    geometry: ExocetGeometry,
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.juniorExocet,
      difficulty: 'expert',
      premiseCells: [...geometry.baseCells, ...geometry.targetCells, ...geometry.companionCells],
      eliminations,
      placement: null,
    }
  }

  private getMiniLine(boxIndex: number, line: number, horizontal: boolean): number[] {
    return this.topology.getBoxCells(boxIndex).filter((cellIndex) =>
      (horizontal ? this.topology.getRowIndex(cellIndex) : this.topology.getColumnIndex(cellIndex)) === line,
    )
  }

  private getCrossLine(cellIndex: number, horizontal: boolean): number {
    return horizontal
      ? this.topology.getColumnIndex(cellIndex)
      : this.topology.getRowIndex(cellIndex)
  }

  private cellAt(line: number, crossLine: number, horizontal: boolean): number {
    return horizontal ? line * SUDOKU.size + crossLine : crossLine * SUDOKU.size + line
  }

  private containsAll(candidates: ReadonlySet<number>, required: ReadonlySet<number>): boolean {
    return [...required].every((digit) => candidates.has(digit))
  }

  private combinations<T>(values: readonly T[], size: number): T[][] {
    const results: T[][] = []
    const visit = (start: number, selected: T[]): void => {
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
