import type { Difficulty } from '../../constants'
import {
  TechniqueRegistry,
  type TechniqueId,
} from '../logic/TechniqueRegistry'

export interface DifficultyTechniqueProfile {
  readonly tierStepCount: number
  readonly distinctTierTechniqueCount: number
}

export interface DifficultyProfileRequirement {
  readonly minimumTierSteps: number
  readonly minimumDistinctTierTechniques: number
}

type TechniqueHistogram = Readonly<Partial<Record<TechniqueId, number>>>
export type DifficultyProfileRequirements = Readonly<
  Partial<Record<Difficulty, DifficultyProfileRequirement>>
>

export class DifficultyProfilePolicy {
  private readonly requirements: DifficultyProfileRequirements
  private readonly registry: TechniqueRegistry

  public constructor(
    requirements: DifficultyProfileRequirements = {},
    registry = new TechniqueRegistry(),
  ) {
    this.requirements = requirements
    this.registry = registry
  }

  public getProfile(
    difficulty: Difficulty,
    histogram: TechniqueHistogram,
  ): DifficultyTechniqueProfile {
    const tierEntries = Object.entries(histogram).filter(([techniqueId, count]) =>
      (count ?? 0) > 0 && this.registry.get(techniqueId as TechniqueId).difficulty === difficulty,
    )
    return {
      tierStepCount: tierEntries.reduce((total, [, count]) => total + (count ?? 0), 0),
      distinctTierTechniqueCount: tierEntries.length,
    }
  }

  public accepts(difficulty: Difficulty, histogram: TechniqueHistogram): boolean {
    const requirement = this.getRequirement(difficulty)
    const profile = this.getProfile(difficulty, histogram)
    return profile.tierStepCount >= requirement.minimumTierSteps &&
      profile.distinctTierTechniqueCount >= requirement.minimumDistinctTierTechniques
  }

  public getRequirement(difficulty: Difficulty): DifficultyProfileRequirement {
    return this.requirements[difficulty] ?? {
      minimumTierSteps: 0,
      minimumDistinctTierTechniques: 0,
    }
  }
}