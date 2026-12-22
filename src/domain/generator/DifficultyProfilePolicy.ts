import {
  DifficultyProfilePolicy as CoreDifficultyProfilePolicy,
  type DifficultyProfileRequirements,
} from '@sudokufun/core/generator'
import {
  TechniqueRegistry,
} from '@sudokufun/core/logic'

export const CATALOG_DIFFICULTY_PROFILE_REQUIREMENTS: DifficultyProfileRequirements = {
  medium: {
    minimumTierSteps: 3,
    minimumDistinctTierTechniques: 2,
  },
  hard: {
    minimumTierSteps: 3,
    minimumDistinctTierTechniques: 2,
  },
  expert: {
    minimumTierSteps: 3,
    minimumDistinctTierTechniques: 2,
  },
}

export class DifficultyProfilePolicy extends CoreDifficultyProfilePolicy {
  public constructor(registry = new TechniqueRegistry()) {
    super(CATALOG_DIFFICULTY_PROFILE_REQUIREMENTS, registry)
  }
}