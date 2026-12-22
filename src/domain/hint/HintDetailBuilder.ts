import { SUDOKU } from '../../constants'
import { SudokuGrid } from '@sudokufun/core/model'
import { SudokuTopology } from '@sudokufun/core/model'
import { LogicalBoard } from '@sudokufun/core/logic'
import type { CandidateChange, LogicalStep } from '@sudokufun/core/logic'
import type {
  HintCellDetail,
  HintConclusionDetail,
  HintLearningDetails,
  HintUnitDetail,
} from './HintProposal'
import { HintStrategyInsightBuilder } from './HintStrategyInsightBuilder'
import type { TechniqueId } from '@sudokufun/core/logic'

export class HintDetailBuilder {
  private readonly topology: SudokuTopology
  private readonly insightBuilder: HintStrategyInsightBuilder

  public constructor(
    topology = new SudokuTopology(),
    insightBuilder = new HintStrategyInsightBuilder(),
  ) {
    this.topology = topology
    this.insightBuilder = insightBuilder
  }

  public build(
    grid: SudokuGrid,
    step: Pick<LogicalStep, 'premiseCells' | 'eliminations' | 'placement'>,
    priorEliminations: readonly CandidateChange[] = [],
    techniqueId: TechniqueId | null = null,
  ): HintLearningDetails {
    const board = new LogicalBoard(grid)
    board.eliminate(priorEliminations)
    const conclusions = this.createConclusions(board, step)
    const involvedCells = this.unique([
      ...step.premiseCells,
      ...conclusions.map((conclusion) => conclusion.cellIndex),
    ])
    const premises = this.unique(step.premiseCells).map((cellIndex) =>
      this.createCellDetail(board, cellIndex),
    )
    return {
      premises,
      conclusions,
      units: this.createUnits(involvedCells),
      strategy: this.insightBuilder.build(techniqueId, premises, conclusions),
    }
  }

  private createConclusions(
    board: LogicalBoard,
    step: Pick<LogicalStep, 'eliminations' | 'placement'>,
  ): HintConclusionDetail[] {
    const eliminationsByCell = new Map<number, number[]>()
    for (const elimination of step.eliminations) {
      const digits = eliminationsByCell.get(elimination.cellIndex) ?? []
      digits.push(elimination.digit)
      eliminationsByCell.set(elimination.cellIndex, digits)
    }

    const conclusions: HintConclusionDetail[] = [...eliminationsByCell].map(([cellIndex, digits]) => {
      const candidatesBefore = this.candidates(board, cellIndex)
      const removed = [...new Set(digits)].sort((first, second) => first - second)
      return {
        cellIndex,
        coordinate: this.coordinate(cellIndex),
        action: 'eliminate',
        digits: removed,
        valueBefore: board.getValue(cellIndex),
        valueAfter: board.getValue(cellIndex),
        candidatesBefore,
        candidatesAfter: candidatesBefore.filter((digit) => !removed.includes(digit)),
      }
    })

    if (step.placement !== null) {
      const { cellIndex, digit } = step.placement
      const valueBefore = board.getValue(cellIndex)
      conclusions.push({
        cellIndex,
        coordinate: this.coordinate(cellIndex),
        action: valueBefore === SUDOKU.emptyCell ? 'place' : 'correct',
        digits: [digit],
        valueBefore,
        valueAfter: digit,
        candidatesBefore: this.candidates(board, cellIndex),
        candidatesAfter: [],
      })
    }
    return conclusions.sort((first, second) => first.cellIndex - second.cellIndex)
  }

  private createCellDetail(board: LogicalBoard, cellIndex: number): HintCellDetail {
    return {
      cellIndex,
      coordinate: this.coordinate(cellIndex),
      value: board.getValue(cellIndex),
      candidates: this.candidates(board, cellIndex),
    }
  }

  private createUnits(cellIndexes: readonly number[]): HintUnitDetail[] {
    const unitDefinitions = [
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Row ${index + 1}`,
        cells: this.topology.getRowCells(index),
      })),
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Column ${index + 1}`,
        cells: this.topology.getColumnCells(index),
      })),
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Box ${index + 1}`,
        cells: this.topology.getBoxCells(index),
      })),
    ]
    const involved = new Set(cellIndexes)
    return unitDefinitions.flatMap((unit) => {
      const cells = unit.cells.filter((cellIndex) => involved.has(cellIndex))
      return cells.length === 0 ? [] : [{ label: unit.label, cellIndexes: cells }]
    })
  }

  private candidates(board: LogicalBoard, cellIndex: number): number[] {
    return [...board.getCandidates(cellIndex)].sort((first, second) => first - second)
  }

  private coordinate(cellIndex: number): string {
    return `r${this.topology.getRowIndex(cellIndex) + 1}c${this.topology.getColumnIndex(cellIndex) + 1}`
  }

  // Keeps the given order: wing explanations rely on the pivot being the first premise.
  private unique(values: readonly number[]): number[] {
    return [...new Set(values)]
  }
}