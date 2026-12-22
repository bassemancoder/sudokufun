import { SUDOKU } from '../../../constants'
import { SudokuGrid } from '../../SudokuGrid'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class StrategyTestBoard {
  public create(restrictions: readonly (readonly [number, readonly number[]])[]): LogicalBoard {
    const board = new LogicalBoard(SudokuGrid.empty())
    board.apply(this.createRestrictionStep(restrictions))
    return board
  }

  private createRestrictionStep(
    restrictions: readonly (readonly [number, readonly number[]])[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.nakedSingle,
      difficulty: 'entry',
      premiseCells: [],
      eliminations: restrictions.flatMap(([cellIndex, candidates]) =>
        SUDOKU.digits
          .filter((digit) => !candidates.includes(digit))
          .map((digit) => ({ cellIndex, digit })),
      ),
      placement: null,
    }
  }
}