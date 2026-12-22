import type { CandidateChange, LogicalBranch, LogicalStep } from '../logic/LogicalStep'
import type { TechniqueId } from '../logic/TechniqueRegistry'

export interface SemanticHintBranch {
  readonly assumption: CandidateChange & { readonly isTrue: boolean }
  readonly steps: readonly SemanticHint[]
  readonly contradiction: boolean
}

export interface SemanticHint {
  readonly techniqueId: TechniqueId
  readonly premiseCells: readonly number[]
  readonly eliminations: readonly CandidateChange[]
  readonly placement: CandidateChange | null
  readonly chainDepth: number
  readonly branches: readonly SemanticHintBranch[]
}

export function toSemanticHint(step: LogicalStep): SemanticHint {
  return {
    techniqueId: step.techniqueId,
    premiseCells: [...step.premiseCells],
    eliminations: step.eliminations.map((change) => ({ ...change })),
    placement: step.placement === null ? null : { ...step.placement },
    chainDepth: step.chainDepth ?? 0,
    branches: (step.branches ?? []).map(toSemanticBranch),
  }
}

function toSemanticBranch(branch: LogicalBranch): SemanticHintBranch {
  return {
    assumption: { ...branch.assumption },
    steps: branch.steps.map(toSemanticHint),
    contradiction: branch.contradiction,
  }
}