import { SudokuGrid } from '@sudokufun/core/model'
import type { CandidateChange } from '@sudokufun/core/logic'
import { SemanticHintService } from '@sudokufun/core/hints'
import { HintDetailBuilder } from './HintDetailBuilder'
import { HintPresenter } from './HintPresenter'
import type { HintProposal } from './HintProposal'

export class HintService {
  private readonly semanticHints: Pick<SemanticHintService, 'getNextHint'>
  private readonly presenter: HintPresenter
  private readonly detailBuilder: HintDetailBuilder

  public constructor(
    semanticHints: Pick<SemanticHintService, 'getNextHint'> = new SemanticHintService(),
    detailBuilder = new HintDetailBuilder(),
  ) {
    this.semanticHints = semanticHints
    this.detailBuilder = detailBuilder
    this.presenter = new HintPresenter(detailBuilder)
  }

  public getNextHint(
    grid: SudokuGrid,
    priorEliminations: readonly CandidateChange[] = [],
  ): HintProposal | null {
    const hint = this.semanticHints.getNextHint(grid, priorEliminations)
    return hint === null ? null : this.presenter.present(grid, hint, priorEliminations)
  }

  public getIncorrectEntryHint(
    grid: SudokuGrid,
    cellIndex: number,
    correctDigit: number,
  ): HintProposal {
    const step = {
      premiseCells: [cellIndex],
      eliminations: [],
      placement: { cellIndex, digit: correctDigit },
    }
    return {
      techniqueId: null,
      technique: 'Incorrect Entry',
      pivotCell: null,
      ...step,
      explanation: 'This entry makes the puzzle unsolvable. Correct it before continuing.',
      details: this.detailBuilder.build(grid, step, [], null),
    }
  }
}