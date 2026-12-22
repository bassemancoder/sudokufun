import { GENERATION, SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalBranch, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS, type TechniqueId } from '../TechniqueRegistry'
import { BranchPropagator, type BranchPropagationResult } from '../graph/BranchPropagator'
import { createBranchStrategies } from './DynamicStrongChainStrategy'

type ForcingMode = 'cell' | 'unit' | 'contradiction'

export class ForcingChainStrategy extends LogicalStrategy {
  private readonly mode: ForcingMode
  private readonly propagator: BranchPropagator
  private readonly topology: SudokuTopology

  public constructor(
    mode: ForcingMode,
    propagator = new BranchPropagator(createBranchStrategies()),
    topology = new SudokuTopology(),
  ) {
    super()
    this.mode = mode
    this.propagator = propagator
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    if (this.mode === 'cell') return this.findCellForcing(board)
    if (this.mode === 'unit') return this.findUnitForcing(board)
    return this.findContradiction(board)
  }

  private findCellForcing(board: LogicalBoard): LogicalStep | null {
    let attemptedAssumptions = 0
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const candidates = [...board.getCandidates(cellIndex)]
      if (candidates.length < 3 || candidates.length > 4) continue
      if (attemptedAssumptions + candidates.length > GENERATION.maximumBranchAssumptions) return null
      attemptedAssumptions += candidates.length
      const assumptions = candidates.map((digit) =>
        ({ cellIndex, digit, isTrue: true }) as const,
      )
      const step = this.findCommonConclusion(
        board,
        assumptions,
        TECHNIQUE_IDS.cellForcingChain,
      )
      if (step !== null) return step
    }
    return null
  }

  private findUnitForcing(board: LogicalBoard): LogicalStep | null {
    let attemptedAssumptions = 0
    for (const house of this.topology.getHouses()) {
      for (const digit of SUDOKU.digits) {
        const cells = house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
        if (cells.length < 3 || cells.length > 4) continue
        if (attemptedAssumptions + cells.length > GENERATION.maximumBranchAssumptions) return null
        attemptedAssumptions += cells.length
        const assumptions = cells.map((cellIndex) =>
          ({ cellIndex, digit, isTrue: true }) as const,
        )
        const step = this.findCommonConclusion(
          board,
          assumptions,
          TECHNIQUE_IDS.unitForcingChain,
        )
        if (step !== null) return step
      }
    }
    return null
  }

  private findContradiction(board: LogicalBoard): LogicalStep | null {
    let attemptedAssumptions = 0
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (board.getCandidates(cellIndex).size > 3) continue
      for (const digit of board.getCandidates(cellIndex)) {
        if (attemptedAssumptions >= GENERATION.maximumBranchAssumptions) return null
        const onAssumption = { cellIndex, digit, isTrue: true } as const
        const offAssumption = { cellIndex, digit, isTrue: false } as const
        const onResult = this.propagator.propagate(board, onAssumption)
        attemptedAssumptions += 1
        if (onResult.contradiction) {
          return this.createContradictionStep(
            { cellIndex, digit },
            false,
            [this.toBranch(onAssumption, onResult)],
          )
        }
        if (attemptedAssumptions >= GENERATION.maximumBranchAssumptions) return null
        const offResult = this.propagator.propagate(board, offAssumption)
        attemptedAssumptions += 1
        if (offResult.contradiction) {
          return this.createContradictionStep(
            { cellIndex, digit },
            true,
            [this.toBranch(offAssumption, offResult)],
          )
        }
      }
    }
    return null
  }

  private findCommonConclusion(
    board: LogicalBoard,
    assumptions: readonly (CandidateChange & { readonly isTrue: boolean })[],
    techniqueId: TechniqueId,
  ): LogicalStep | null {
    const results = assumptions.map((assumption) => this.propagator.propagate(board, assumption))
    if (results.some((result) => result.contradiction)) return null
    const conclusion = this.findBoardConvergence(board, results)
    if (conclusion === null) return null
    return this.createConvergenceStep(techniqueId, assumptions, conclusion, results)
  }

  private findBoardConvergence(
    board: LogicalBoard,
    results: readonly BranchPropagationResult[],
  ): { readonly change: CandidateChange; readonly isTrue: boolean } | null {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (!board.isEmpty(cellIndex)) continue
      const values = results.map((result) => result.board.getValue(cellIndex))
      if (values[0] !== SUDOKU.emptyCell && values.every((value) => value === values[0])) {
        return { change: { cellIndex, digit: values[0] }, isTrue: true }
      }
      for (const digit of board.getCandidates(cellIndex)) {
        if (results.every((result) => this.isCandidateFalse(result.board, cellIndex, digit))) {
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

  private createConvergenceStep(
    techniqueId: TechniqueId,
    assumptions: readonly (CandidateChange & { readonly isTrue: boolean })[],
    conclusion: { readonly change: CandidateChange; readonly isTrue: boolean },
    results: readonly BranchPropagationResult[],
  ): LogicalStep {
    const branches = results.map((result, index) => this.toBranch(assumptions[index], result))
    const chainDepth = Math.max(...branches.map((branch) => branch.steps.length + 1))
    return {
      techniqueId,
      difficulty: 'expert',
      premiseCells: [...new Set([
        ...assumptions.map((item) => item.cellIndex),
        ...branches.flatMap((branch) => branch.steps.flatMap((step) => step.premiseCells)),
      ])],
      eliminations: conclusion.isTrue ? [] : [conclusion.change],
      placement: conclusion.isTrue ? conclusion.change : null,
      chainDepth,
      branches,
    }
  }

  private createContradictionStep(
    change: CandidateChange,
    isTrue: boolean,
    branches: readonly LogicalBranch[],
  ): LogicalStep {
    const chainDepth = Math.max(...branches.map((branch) => branch.steps.length + 1))
    return {
      techniqueId: TECHNIQUE_IDS.contradictionForcingChain,
      difficulty: 'expert',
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
