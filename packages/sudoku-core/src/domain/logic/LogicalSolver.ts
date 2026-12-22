import {
  DIFFICULTY_RANK,
  GENERATION,
  type Difficulty,
} from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { LogicalBoard } from './LogicalBoard'
import type { CandidateChange, LogicalSolveResult, LogicalStep } from './LogicalStep'
import { LogicalStrategy } from './LogicalStrategy'
import { TechniqueRegistry } from './TechniqueRegistry'
import { TECHNIQUE_IDS, type TechniqueId } from './TechniqueRegistry'
import { AlmostLockedSetStrategy } from './strategies/AlmostLockedSetStrategy'
import { BUGStrategy } from './strategies/BUGStrategy'
import { FinnedFishStrategy } from './strategies/FinnedFishStrategy'
import { EmptyRectangleStrategy } from './strategies/EmptyRectangleStrategy'
import { DynamicStrongChainStrategy } from './strategies/DynamicStrongChainStrategy'
import { FireworksStrategy } from './strategies/FireworksStrategy'
import { ForcingChainStrategy } from './strategies/ForcingChainStrategy'
import { FishStrategy } from './strategies/FishStrategy'
import { GroupedChainStrategy } from './strategies/GroupedChainStrategy'
import { LockedCandidatesStrategy } from './strategies/LockedCandidatesStrategy'
import { MultiColoringStrategy } from './strategies/MultiColoringStrategy'
import { SingleStrategy } from './strategies/SingleStrategy'
import { SKLoopStrategy } from './strategies/SKLoopStrategy'
import { SubsetStrategy } from './strategies/SubsetStrategy'
import { SueDeCoqStrategy } from './strategies/SueDeCoqStrategy'
import { TridagonStrategy } from './strategies/TridagonStrategy'
import { UniqueRectangleStrategy } from './strategies/UniqueRectangleStrategy'
import { HiddenUniqueRectangleStrategy } from './strategies/HiddenUniqueRectangleStrategy'
import { JuniorExocetStrategy } from './strategies/JuniorExocetStrategy'
import { WWingStrategy } from './strategies/WWingStrategy'
import { WXYZWingStrategy } from './strategies/WXYZWingStrategy'
import { XYChainStrategy } from './strategies/XYChainStrategy'
import { XYWingStrategy } from './strategies/XYWingStrategy'
import { XYZWingStrategy } from './strategies/XYZWingStrategy'
import { SkyscraperStrategy } from './strategies/SkyscraperStrategy'
import { TwoStringKiteStrategy } from './strategies/TwoStringKiteStrategy'
import { SimpleColoringStrategy } from './strategies/SimpleColoringStrategy'
import { ALSXYWingStrategy } from './strategies/ALSXYWingStrategy'

export const DEFAULT_LOGICAL_TECHNIQUE_IDS: readonly TechniqueId[] = [
  TECHNIQUE_IDS.nakedSingle,
  TECHNIQUE_IDS.hiddenSingle,
  TECHNIQUE_IDS.blockElimination,
  TECHNIQUE_IDS.nakedPair,
  TECHNIQUE_IDS.hiddenPair,
  TECHNIQUE_IDS.nakedTriple,
  TECHNIQUE_IDS.hiddenTriple,
  TECHNIQUE_IDS.nakedQuad,
  TECHNIQUE_IDS.hiddenQuad,
  TECHNIQUE_IDS.xWing,
  TECHNIQUE_IDS.skyscraper,
  TECHNIQUE_IDS.twoStringKite,
  TECHNIQUE_IDS.finnedXWing,
  TECHNIQUE_IDS.sashimiXWing,
  TECHNIQUE_IDS.xyWing,
  TECHNIQUE_IDS.xyzWing,
  TECHNIQUE_IDS.wxyzWing,
  TECHNIQUE_IDS.bug,
  TECHNIQUE_IDS.swordfish,
  TECHNIQUE_IDS.finnedSwordfish,
  TECHNIQUE_IDS.sashimiSwordfish,
  TECHNIQUE_IDS.jellyfish,
  TECHNIQUE_IDS.finnedJellyfish,
  TECHNIQUE_IDS.sashimiJellyfish,
  TECHNIQUE_IDS.uniqueRectangle,
  TECHNIQUE_IDS.tridagons,
  TECHNIQUE_IDS.wWing,
  TECHNIQUE_IDS.xyChain,
  TECHNIQUE_IDS.hiddenUniqueRectangle,
  TECHNIQUE_IDS.simpleColoring,
  TECHNIQUE_IDS.groupedChain,
  TECHNIQUE_IDS.emptyRectangle,
  TECHNIQUE_IDS.multiColoring,
  TECHNIQUE_IDS.juniorExocet,
  TECHNIQUE_IDS.fireworks,
  TECHNIQUE_IDS.sueDeCoq,
  TECHNIQUE_IDS.skLoop,
  TECHNIQUE_IDS.almostLockedSet,
  TECHNIQUE_IDS.alsXyWing,
] as const

export const LAST_RESORT_LOGICAL_TECHNIQUE_IDS: readonly TechniqueId[] = [
  TECHNIQUE_IDS.dynamicStrongChain,
  TECHNIQUE_IDS.cellForcingChain,
  TECHNIQUE_IDS.unitForcingChain,
  TECHNIQUE_IDS.contradictionForcingChain,
] as const

export function createLastResortStrategies(): readonly LogicalStrategy[] {
  return [
    new DynamicStrongChainStrategy(),
    new ForcingChainStrategy('cell'),
    new ForcingChainStrategy('unit'),
    new ForcingChainStrategy('contradiction'),
  ]
}

interface StrategyRegistration {
  readonly strategy: LogicalStrategy
  readonly minimumDifficulty: Difficulty
}

interface LogicalRun {
  readonly board: LogicalBoard | null
  readonly steps: LogicalStep[]
}

type LogicalSolverProfile = 'specific-first' | 'legacy'

export class LogicalSolver {
  private readonly strategies: readonly LogicalStrategy[]
  private readonly minimumDifficulties: readonly Difficulty[]
  private readonly techniqueRegistry: TechniqueRegistry

  public constructor(
    strategies?: readonly LogicalStrategy[],
    techniqueRegistry = new TechniqueRegistry(),
    minimumDifficulties?: readonly Difficulty[],
  ) {
    if (strategies === undefined) {
      const registrations = LogicalSolver.createStrategyRegistrations('specific-first')
      this.strategies = registrations.map((item) => item.strategy)
      this.minimumDifficulties = registrations.map((item) => item.minimumDifficulty)
    } else {
      this.strategies = strategies
      this.minimumDifficulties = minimumDifficulties ?? strategies.map(() => 'entry')
    }
    this.techniqueRegistry = techniqueRegistry
  }

  public static createLegacySolver(
    techniqueRegistry = new TechniqueRegistry(),
  ): LogicalSolver {
    const registrations = LogicalSolver.createStrategyRegistrations('legacy')
    return new LogicalSolver(
      registrations.map((item) => item.strategy),
      techniqueRegistry,
      registrations.map((item) => item.minimumDifficulty),
    )
  }

  public solve(grid: SudokuGrid): LogicalSolveResult {
    return this.createResult(this.run(grid, false, 'impossible'))
  }

  public solveThrough(grid: SudokuGrid, maximumDifficulty: Difficulty): LogicalSolveResult {
    return this.createResult(this.run(grid, false, maximumDifficulty))
  }

  public findNextPlacement(grid: SudokuGrid): readonly LogicalStep[] {
    return this.run(grid, true, 'impossible').steps
  }

  public findNextStep(
    grid: SudokuGrid,
    priorEliminations: readonly CandidateChange[] = [],
  ): LogicalStep | null {
    if (grid.hasConflicts()) return null
    const board = new LogicalBoard(grid)
    board.eliminate(priorEliminations)
    if (board.hasContradiction()) return null
    return this.findStep(board, 'impossible')
  }

  private run(
    grid: SudokuGrid,
    stopAtPlacement: boolean,
    maximumDifficulty: Difficulty,
  ): LogicalRun {
    if (grid.hasConflicts()) return { board: null, steps: [] }
    const board = new LogicalBoard(grid)
    const steps: LogicalStep[] = []

    while (
      !board.isSolved() &&
      !board.hasContradiction() &&
      steps.length < GENERATION.maximumLogicalSteps
    ) {
      const step = this.findStep(board, maximumDifficulty)
      if (step === null) break
      board.apply(step)
      steps.push(step)
      if (stopAtPlacement && step.placement !== null) break
    }
    return { board, steps }
  }

  private findStep(board: LogicalBoard, maximumDifficulty: Difficulty): LogicalStep | null {
    for (let index = 0; index < this.strategies.length; index += 1) {
      if (
        DIFFICULTY_RANK[this.minimumDifficulties[index]] >
        DIFFICULTY_RANK[maximumDifficulty]
      ) continue
      const strategy = this.strategies[index]
      const step = strategy.find(board)
      if (
        step !== null &&
        DIFFICULTY_RANK[step.difficulty] <= DIFFICULTY_RANK[maximumDifficulty]
      ) return step
    }
    return null
  }

  private createResult(run: LogicalRun): LogicalSolveResult {
    const { board, steps } = run
    const difficulty = steps.reduce<Difficulty>(
      (highest, step) => DIFFICULTY_RANK[step.difficulty] > DIFFICULTY_RANK[highest]
        ? step.difficulty
        : highest,
      'entry',
    )
    return {
      solved: board !== null && board.isSolved() && !board.hasContradiction(),
      difficulty,
      effortScore: steps.reduce(
        (score, step) => score + this.techniqueRegistry.get(step.techniqueId).effortWeight,
        0,
      ),
      maximumChainDepth: Math.max(0, ...steps.map((step) => step.chainDepth ?? 0)),
      steps,
    }
  }

  private static createStrategyRegistrations(
    profile: LogicalSolverProfile,
  ): readonly StrategyRegistration[] {
    const mediumPatterns = profile === 'legacy'
      ? [
        registration(new FishStrategy(2, 'medium'), 'medium'),
        registration(new SkyscraperStrategy(), 'medium'),
        registration(new TwoStringKiteStrategy(), 'medium'),
      ]
      : [
        registration(new SkyscraperStrategy(), 'medium'),
        registration(new TwoStringKiteStrategy(), 'medium'),
        registration(new FishStrategy(2, 'medium'), 'medium'),
      ]
    const hardPatterns = profile === 'legacy'
      ? [registration(new WXYZWingStrategy(), 'hard')]
      : []
    const hardFallbacks = profile === 'legacy'
      ? []
      : [
        registration(new WXYZWingStrategy(), 'hard'),
        registration(new XYChainStrategy(), 'hard'),
      ]
    const expertPatterns = [
      registration(new EmptyRectangleStrategy(), 'expert'),
      registration(new MultiColoringStrategy(), 'expert'),
      registration(new JuniorExocetStrategy(), 'expert'),
      registration(new FireworksStrategy(), 'expert'),
    ]
    return [
      registration(new SingleStrategy(), 'entry'),
      registration(new LockedCandidatesStrategy(), 'easy'),
      registration(new SubsetStrategy(2, false, 'medium'), 'medium'),
      registration(new SubsetStrategy(2, true, 'medium'), 'medium'),
      registration(new SubsetStrategy(3, false, 'medium'), 'medium'),
      registration(new SubsetStrategy(3, true, 'medium'), 'medium'),
      registration(new SubsetStrategy(4, false, 'medium'), 'medium'),
      registration(new SubsetStrategy(4, true, 'medium'), 'medium'),
      ...mediumPatterns,
      registration(new FinnedFishStrategy(2, false, 'medium'), 'medium'),
      registration(new FinnedFishStrategy(2, true, 'medium'), 'medium'),
      registration(new XYWingStrategy(), 'medium'),
      registration(new XYZWingStrategy(), 'medium'),
      ...hardPatterns,
      registration(new BUGStrategy(), 'hard'),
      registration(new FishStrategy(3, 'hard'), 'hard'),
      registration(new FinnedFishStrategy(3, false, 'hard'), 'hard'),
      registration(new FinnedFishStrategy(3, true, 'hard'), 'hard'),
      registration(new FishStrategy(4, 'hard'), 'hard'),
      registration(new FinnedFishStrategy(4, false, 'hard'), 'hard'),
      registration(new FinnedFishStrategy(4, true, 'hard'), 'hard'),
      registration(new UniqueRectangleStrategy(), 'hard'),
      registration(new TridagonStrategy(), 'hard'),
      registration(new WWingStrategy(), 'hard'),
      ...(profile === 'legacy' ? [registration(new XYChainStrategy(), 'hard')] : []),
      registration(new HiddenUniqueRectangleStrategy(), 'hard'),
      registration(new SimpleColoringStrategy(), 'hard'),
      ...hardFallbacks,
      ...(profile === 'legacy'
        ? [registration(new GroupedChainStrategy(), 'expert'), ...expertPatterns]
        : [...expertPatterns, registration(new GroupedChainStrategy(), 'expert')]),
      registration(new SueDeCoqStrategy(), 'master'),
      registration(new SKLoopStrategy(), 'master'),
      registration(new ALSXYWingStrategy(), 'master'),
      registration(new AlmostLockedSetStrategy(), 'master'),
    ]
  }
}

function registration(
  strategy: LogicalStrategy,
  minimumDifficulty: Difficulty,
): StrategyRegistration {
  return { strategy, minimumDifficulty }
}