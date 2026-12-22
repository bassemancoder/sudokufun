import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class SueDeCoqStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const line of this.getLines()) {
      for (const box of this.topology.getHouses().slice(SUDOKU.size * 2)) {
        const intersection = line.filter((cellIndex) => box.includes(cellIndex) && board.isEmpty(cellIndex))
        if (intersection.length < 2 || intersection.length > 3) continue
        const allIntersectionCells = line.filter((cellIndex) => box.includes(cellIndex))
        if (allIntersectionCells.some((cellIndex) => board.isEmpty(cellIndex) && !intersection.includes(cellIndex))) continue
        const intersectionDigits = this.unionCandidates(board, intersection)
        if (intersectionDigits.size !== intersection.length + 2) continue

        const lineSupports = line.filter((cellIndex) =>
          !box.includes(cellIndex) && this.isBivalueSubset(board, cellIndex, intersectionDigits),
        )
        const boxSupports = box.filter((cellIndex) =>
          !line.includes(cellIndex) && this.isBivalueSubset(board, cellIndex, intersectionDigits),
        )
        for (const lineSupport of lineSupports) {
          const lineDigits = board.getCandidates(lineSupport)
          for (const boxSupport of boxSupports) {
            const boxDigits = board.getCandidates(boxSupport)
            if ([...lineDigits].some((digit) => boxDigits.has(digit))) continue
            const eliminations = this.findEliminations(
              board,
              line,
              box,
              intersection,
              lineSupport,
              boxSupport,
              intersectionDigits,
            )
            if (eliminations.length === 0) continue
            return {
              techniqueId: TECHNIQUE_IDS.sueDeCoq,
              difficulty: 'master',
              premiseCells: [...intersection, lineSupport, boxSupport],
              eliminations,
              placement: null,
            }
          }
        }
      }
    }
    return null
  }

  private findEliminations(
    board: LogicalBoard,
    line: readonly number[],
    box: readonly number[],
    intersection: readonly number[],
    lineSupport: number,
    boxSupport: number,
    intersectionDigits: ReadonlySet<number>,
  ): CandidateChange[] {
    const lineDigits = board.getCandidates(lineSupport)
    const boxDigits = board.getCandidates(boxSupport)
    const protectedCells = new Set([...intersection, lineSupport, boxSupport])
    const changes = new Map<string, CandidateChange>()
    this.collectEliminations(board, line, protectedCells, lineDigits, changes)
    this.collectEliminations(board, box, protectedCells, boxDigits, changes)
    const remainingDigits = new Set(
      [...intersectionDigits].filter((digit) => !lineDigits.has(digit) && !boxDigits.has(digit)),
    )
    this.collectEliminations(board, [...line, ...box], protectedCells, remainingDigits, changes)
    return [...changes.values()]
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

  private isBivalueSubset(
    board: LogicalBoard,
    cellIndex: number,
    candidates: ReadonlySet<number>,
  ): boolean {
    const cellCandidates = board.getCandidates(cellIndex)
    return board.isEmpty(cellIndex) &&
      cellCandidates.size === 2 &&
      [...cellCandidates].every((digit) => candidates.has(digit))
  }

  private unionCandidates(board: LogicalBoard, cells: readonly number[]): Set<number> {
    return new Set(cells.flatMap((cellIndex) => [...board.getCandidates(cellIndex)]))
  }

  private getLines(): readonly (readonly number[])[] {
    return [
      ...Array.from({ length: SUDOKU.size }, (_, index) => this.topology.getRowCells(index)),
      ...Array.from({ length: SUDOKU.size }, (_, index) => this.topology.getColumnCells(index)),
    ]
  }
}
