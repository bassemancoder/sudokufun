import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface TridagonBox {
  readonly cells: readonly number[]
  readonly parity: 0 | 1
}

export class TridagonStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digits of this.combinations([...SUDOKU.digits], 3)) {
      const digitSet = new Set(digits)
      for (let firstBand = 0; firstBand < SUDOKU.boxSize; firstBand += 1) {
        for (let secondBand = firstBand + 1; secondBand < SUDOKU.boxSize; secondBand += 1) {
          for (let firstStack = 0; firstStack < SUDOKU.boxSize; firstStack += 1) {
            for (let secondStack = firstStack + 1; secondStack < SUDOKU.boxSize; secondStack += 1) {
              const boxIndexes = [
                firstBand * SUDOKU.boxSize + firstStack,
                firstBand * SUDOKU.boxSize + secondStack,
                secondBand * SUDOKU.boxSize + firstStack,
                secondBand * SUDOKU.boxSize + secondStack,
              ]
              const boxes = boxIndexes.map((boxIndex) => this.readBox(board, boxIndex, digitSet))
              if (boxes.some((box) => box === null)) continue
              const patterns = boxes as TridagonBox[]
              const oddParityCount = patterns.filter((box) => box.parity === 1).length
              if (oddParityCount !== 1 && oddParityCount !== 3) continue
              const patternCells = patterns.flatMap((box) => box.cells)
              const guardians = patternCells.filter((cellIndex) =>
                [...board.getCandidates(cellIndex)].some((digit) => !digitSet.has(digit)),
              )
              if (guardians.length !== 1) continue
              const guardian = guardians[0]
              const eliminations = digits
                .filter((digit) => board.getCandidates(guardian).has(digit))
                .map((digit) => ({ cellIndex: guardian, digit }))
              if (eliminations.length === 0) continue
              return {
                techniqueId: TECHNIQUE_IDS.tridagons,
                difficulty: 'hard',
                premiseCells: patternCells,
                eliminations,
                placement: null,
              }
            }
          }
        }
      }
    }
    return null
  }

  private readBox(
    board: LogicalBoard,
    boxIndex: number,
    digits: ReadonlySet<number>,
  ): TridagonBox | null {
    const cells = this.topology.getBoxCells(boxIndex).filter((cellIndex) =>
      [...digits].some((digit) => board.getCandidates(cellIndex).has(digit)),
    )
    if (cells.length !== SUDOKU.boxSize) return null
    const localRows = cells.map((cellIndex) => this.topology.getRowIndex(cellIndex) % SUDOKU.boxSize)
    const localColumns = cells.map((cellIndex) => this.topology.getColumnIndex(cellIndex) % SUDOKU.boxSize)
    if (new Set(localRows).size !== SUDOKU.boxSize || new Set(localColumns).size !== SUDOKU.boxSize) return null
    const availableDigits = new Set(cells.flatMap((cellIndex) =>
      [...board.getCandidates(cellIndex)].filter((digit) => digits.has(digit)),
    ))
    if (availableDigits.size !== digits.size) return null
    const columnsByRow = [...cells]
      .sort((first, second) => this.topology.getRowIndex(first) - this.topology.getRowIndex(second))
      .map((cellIndex) => this.topology.getColumnIndex(cellIndex) % SUDOKU.boxSize)
    return { cells, parity: this.permutationParity(columnsByRow) }
  }

  private permutationParity(values: readonly number[]): 0 | 1 {
    let inversions = 0
    for (let first = 0; first < values.length; first += 1) {
      for (let second = first + 1; second < values.length; second += 1) {
        if (values[first] > values[second]) inversions += 1
      }
    }
    return inversions % 2 as 0 | 1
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
