import { GENERATION, SUDOKU } from '../../../constants'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalBranch, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'
import { BranchPropagator, type BranchPropagationResult } from '../graph/BranchPropagator'
import { BUGStrategy } from './BUGStrategy'
import { FinnedFishStrategy } from './FinnedFishStrategy'
import { FishStrategy } from './FishStrategy'
import { LockedCandidatesStrategy } from './LockedCandidatesStrategy'
import { SingleStrategy } from './SingleStrategy'
import { SubsetStrategy } from './SubsetStrategy'
import { UniqueRectangleStrategy } from './UniqueRectangleStrategy'
import { WXYZWingStrategy } from './WXYZWingStrategy'
import { XYWingStrategy } from './XYWingStrategy'
import { XYZWingStrategy } from './XYZWingStrategy'

export class DynamicStrongChainStrategy extends LogicalStrategy {
  private readonly propagator: BranchPropagator

  public constructor(propagator = new BranchPropagator(createBranchStrategies())) {
    super()
    this.propagator = propagator
  }

  public find(board: LogicalBoard): LogicalStep | null {
    let attemptedAssumptions = 0
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      for (const digit of board.getCandidates(cellIndex)) {
        if (attemptedAssumptions >= GENERATION.maximumBranchAssumptions) return null
        attemptedAssumptions += 1
        const onAssumption = { cellIndex, digit, isTrue: true } as const
        const offAssumption = { cellIndex, digit, isTrue: false } as const
        const onBranch = this.propagator.propagate(board, onAssumption)
        const offBranch = this.propagator.propagate(board, offAssumption)
        if (onBranch.contradiction) {
          return this.createStep(
            { cellIndex, digit },
            false,
            [this.toBranch(onAssumption, onBranch), this.toBranch(offAssumption, offBranch)],
          )
        }
        if (offBranch.contradiction) {
          return this.createStep(
            { cellIndex, digit },
            true,
            [this.toBranch(onAssumption, onBranch), this.toBranch(offAssumption, offBranch)],
          )
        }
        const convergence = this.findConvergence(board, onBranch.board, offBranch.board)
        if (convergence !== null) {
          return this.createStep(
            convergence.change,
            convergence.isTrue,
            [this.toBranch(onAssumption, onBranch), this.toBranch(offAssumption, offBranch)],
          )
        }
      }
    }
    return null
  }

  private findConvergence(
    source: LogicalBoard,
    onBoard: LogicalBoard,
    offBoard: LogicalBoard,
  ): { readonly change: CandidateChange; readonly isTrue: boolean } | null {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (!source.isEmpty(cellIndex)) continue
      const onValue = onBoard.getValue(cellIndex)
      const offValue = offBoard.getValue(cellIndex)
      if (onValue !== SUDOKU.emptyCell && onValue === offValue) {
        return { change: { cellIndex, digit: onValue }, isTrue: true }
      }
      for (const digit of source.getCandidates(cellIndex)) {
        if (this.isCandidateFalse(onBoard, cellIndex, digit) &&
          this.isCandidateFalse(offBoard, cellIndex, digit)) {
          return { change: { cellIndex, digit }, isTrue: false }
        }
      }
    }
    return null
  }

  private isCandidateFalse(board: LogicalBoard, cellIndex: number, digit: number): boolean {
    const value = board.getValue(cellIndex)
    if (value !== SUDOKU.emptyCell) return value !== digit
    return !board.getCandidates(cellIndex).has(digit)
  }

  private createStep(
    change: CandidateChange,
    isTrue: boolean,
    branches: readonly LogicalBranch[],
  ): LogicalStep {
    const chainDepth = Math.max(...branches.map((branch) => branch.steps.length + 1))
    return {
      techniqueId: TECHNIQUE_IDS.dynamicStrongChain,
      difficulty: 'hard',
      premiseCells: [...new Set(branches.flatMap((branch) => [
        branch.assumption.cellIndex,
        ...branch.steps.flatMap((step) => step.premiseCells),
      ]))],
      eliminations: isTrue ? [] : [change],
      placement: isTrue ? change : null,
      chainDepth,
      branches,
    }
  }

  private toBranch(
    assumption: CandidateChange & { readonly isTrue: boolean },
    result: BranchPropagationResult,
  ): LogicalBranch {
    return {
      assumption,
      steps: result.steps,
      contradiction: result.contradiction,
    }
  }
}

export function createBranchStrategies(): readonly LogicalStrategy[] {
  return [
    new SingleStrategy(),
    new LockedCandidatesStrategy(),
    new SubsetStrategy(2, false, 'medium'),
    new SubsetStrategy(2, true, 'medium'),
    new SubsetStrategy(3, false, 'medium'),
    new SubsetStrategy(3, true, 'medium'),
    new SubsetStrategy(4, false, 'medium'),
    new SubsetStrategy(4, true, 'medium'),
    new FishStrategy(2, 'medium'),
    new FinnedFishStrategy(2, false, 'medium'),
    new FinnedFishStrategy(2, true, 'medium'),
    new XYWingStrategy(),
    new XYZWingStrategy(),
    new WXYZWingStrategy(),
    new BUGStrategy(),
    new FishStrategy(3, 'hard'),
    new FinnedFishStrategy(3, false, 'hard'),
    new FinnedFishStrategy(3, true, 'hard'),
    new FishStrategy(4, 'hard'),
    new UniqueRectangleStrategy(),
  ]
}
