import { GENERATION } from '../../../constants'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import type { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export interface BranchPropagationResult {
  readonly board: LogicalBoard
  readonly steps: readonly LogicalStep[]
  readonly contradiction: boolean
}

export class BranchPropagator {
  private readonly strategies: readonly LogicalStrategy[]

  public constructor(strategies: readonly LogicalStrategy[]) {
    this.strategies = strategies
  }

  public propagate(
    source: LogicalBoard,
    assumption: CandidateChange & { readonly isTrue: boolean },
  ): BranchPropagationResult {
    const board = source.clone()
    board.apply(this.createAssumptionStep(assumption))
    const steps: LogicalStep[] = []

    while (
      !board.isSolved() &&
      !board.hasContradiction() &&
      steps.length < GENERATION.maximumBranchSteps
    ) {
      const step = this.findStep(board)
      if (step === null) break
      board.apply(step)
      steps.push(step)
    }
    return { board, steps, contradiction: board.hasContradiction() }
  }

  private findStep(board: LogicalBoard): LogicalStep | null {
    for (const strategy of this.strategies) {
      const step = strategy.find(board)
      if (step !== null) return step
    }
    return null
  }

  private createAssumptionStep(
    assumption: CandidateChange & { readonly isTrue: boolean },
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.dynamicStrongChain,
      difficulty: 'hard',
      premiseCells: [assumption.cellIndex],
      eliminations: assumption.isTrue ? [] : [assumption],
      placement: assumption.isTrue ? assumption : null,
    }
  }
}
