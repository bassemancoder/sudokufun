import type { SudokuGrid } from '@sudokufun/core/model'
import type { CandidateChange } from '@sudokufun/core/logic'
import { TECHNIQUE_IDS, TechniqueRegistry } from '@sudokufun/core/logic'
import type { SemanticHint } from '@sudokufun/core/hints'
import { LessonRegistry } from '../lessons/LessonRegistry'
import { HintDetailBuilder } from './HintDetailBuilder'
import type { HintProposal } from './HintProposal'

const HINT_TECHNIQUE_NAMES = {
  [TECHNIQUE_IDS.nakedSingle]: 'Naked Single',
} as const

export class HintPresenter {
  private readonly detailBuilder: HintDetailBuilder
  private readonly lessons: LessonRegistry
  private readonly techniques: TechniqueRegistry

  public constructor(
    detailBuilder = new HintDetailBuilder(),
    lessons = new LessonRegistry(),
    techniques = new TechniqueRegistry(),
  ) {
    this.detailBuilder = detailBuilder
    this.lessons = lessons
    this.techniques = techniques
  }

  public present(
    grid: SudokuGrid,
    hint: SemanticHint,
    priorEliminations: readonly CandidateChange[] = [],
  ): HintProposal {
    return {
      techniqueId: hint.techniqueId,
      technique: HINT_TECHNIQUE_NAMES[hint.techniqueId as keyof typeof HINT_TECHNIQUE_NAMES] ??
        this.techniques.get(hint.techniqueId).name,
      pivotCell: hint.techniqueId === TECHNIQUE_IDS.xyWing ||
        hint.techniqueId === TECHNIQUE_IDS.xyzWing
        ? hint.premiseCells[0] ?? null
        : null,
      premiseCells: hint.premiseCells,
      eliminations: hint.eliminations,
      placement: hint.placement,
      explanation: this.lessons.get(hint.techniqueId).rule,
      details: this.detailBuilder.build(
        grid,
        hint,
        priorEliminations,
        hint.techniqueId,
      ),
    }
  }
}