import { DIFFICULTY_RANK, GENERATION, type Difficulty } from '../../constants'
import type { LogicalSolveResult } from './LogicalStep'
import { TechniqueRegistry, type TechniqueId } from './TechniqueRegistry'

export class LogicalDifficultyClassifier {
  private readonly registry: TechniqueRegistry

  public constructor(registry = new TechniqueRegistry()) {
    this.registry = registry
  }

  public classify(result: LogicalSolveResult): Difficulty {
    if (
      result.difficulty === 'master' &&
      result.effortScore >= GENERATION.impossibleMinimumEffortScore &&
      result.maximumChainDepth >= GENERATION.impossibleMinimumChainDepth
    ) return 'impossible'
    return result.difficulty
  }

  public getHardestTechniqueId(result: LogicalSolveResult): TechniqueId {
    const first = result.steps[0]
    if (first === undefined) throw new Error('A logical rating must contain at least one step.')
    return result.steps.reduce((hardest, step) => {
      const current = this.registry.get(step.techniqueId)
      const previous = this.registry.get(hardest)
      const currentRank = DIFFICULTY_RANK[current.difficulty]
      const previousRank = DIFFICULTY_RANK[previous.difficulty]
      return currentRank > previousRank ||
        (currentRank === previousRank && current.priority > previous.priority)
        ? step.techniqueId
        : hardest
    }, first.techniqueId)
  }

  public getTechniqueHistogram(result: LogicalSolveResult): Readonly<Partial<Record<TechniqueId, number>>> {
    const histogram: Partial<Record<TechniqueId, number>> = {}
    for (const step of result.steps) {
      histogram[step.techniqueId] = (histogram[step.techniqueId] ?? 0) + 1
    }
    return histogram
  }
}