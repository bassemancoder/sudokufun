import { SUDOKU, type Difficulty } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { CombinationBuilder } from '../CombinationBuilder'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS, type TechniqueId } from '../TechniqueRegistry'

export class SubsetStrategy extends LogicalStrategy {
  private readonly size: number
  private readonly hidden: boolean
  private readonly difficulty: Difficulty
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    size: number,
    hidden: boolean,
    difficulty: Difficulty,
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    super()
    this.size = size
    this.hidden = hidden
    this.difficulty = difficulty
    this.topology = topology
    this.combinations = combinations
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const house of this.topology.getHouses()) {
      const step = this.hidden
        ? this.findHidden(board, house)
        : this.findNaked(board, house)
      if (step !== null) return step
    }
    return null
  }

  private findNaked(board: LogicalBoard, house: readonly number[]): LogicalStep | null {
    const eligibleCells = house.filter((cellIndex) => {
      const candidateCount = board.getCandidates(cellIndex).size
      return board.isEmpty(cellIndex) && candidateCount >= 2 && candidateCount <= this.size
    })

    for (const cells of this.combinations.build(eligibleCells, this.size)) {
      const digits = new Set(cells.flatMap((cellIndex) => [...board.getCandidates(cellIndex)]))
      if (digits.size !== this.size) continue
      const eliminations = this.eliminateFromOtherCells(board, house, new Set(cells), digits)
      if (eliminations.length > 0) return this.createStep('Naked', cells, eliminations)
    }
    return null
  }

  private findHidden(board: LogicalBoard, house: readonly number[]): LogicalStep | null {
    for (const digits of this.combinations.build([...SUDOKU.digits], this.size)) {
      const digitSet = new Set<number>(digits)
      const cells = house.filter(
        (cellIndex) => board.isEmpty(cellIndex) && [...board.getCandidates(cellIndex)].some((digit) => digitSet.has(digit)),
      )
      if (cells.length !== this.size) continue
      const everyDigitPresent = digits.every((digit) => cells.some((cellIndex) => board.getCandidates(cellIndex).has(digit)))
      if (!everyDigitPresent) continue
      const eliminations = cells.flatMap((cellIndex) =>
        [...board.getCandidates(cellIndex)]
          .filter((digit) => !digitSet.has(digit))
          .map((digit) => ({ cellIndex, digit })),
      )
      if (eliminations.length > 0) return this.createStep('Hidden', cells, eliminations)
    }
    return null
  }

  private eliminateFromOtherCells(
    board: LogicalBoard,
    house: readonly number[],
    subsetCells: ReadonlySet<number>,
    digits: ReadonlySet<number>,
  ): CandidateChange[] {
    return house
      .filter((cellIndex) => board.isEmpty(cellIndex) && !subsetCells.has(cellIndex))
      .flatMap((cellIndex) => [...digits]
        .filter((digit) => board.getCandidates(cellIndex).has(digit))
        .map((digit) => ({ cellIndex, digit })))
      .filter((change) => board.getCandidates(change.cellIndex).size > 1)
  }

  private createStep(
    prefix: string,
    cells: readonly number[],
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: this.getTechniqueId(prefix),
      difficulty: this.difficulty,
      premiseCells: cells,
      eliminations,
      placement: null,
    }
  }

  private getTechniqueId(prefix: string): TechniqueId {
    const ids: Readonly<Record<string, TechniqueId>> = {
      'Naked:2': TECHNIQUE_IDS.nakedPair,
      'Hidden:2': TECHNIQUE_IDS.hiddenPair,
      'Naked:3': TECHNIQUE_IDS.nakedTriple,
      'Hidden:3': TECHNIQUE_IDS.hiddenTriple,
      'Naked:4': TECHNIQUE_IDS.nakedQuad,
      'Hidden:4': TECHNIQUE_IDS.hiddenQuad,
    }
    const id = ids[`${prefix}:${this.size}`]
    if (id === undefined) throw new Error(`Unsupported subset: ${prefix} ${this.size}`)
    return id
  }
}