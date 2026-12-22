import {
  LogicalBoard,
  LogicalSolver,
  type CandidateChange,
  type LogicalStep,
  type TechniqueId,
} from '@sudokufun/core/logic'
import { SUDOKU } from '../constants'
import type { GameSessionPersistence } from '../domain/game/GameSnapshot'
import type { PuzzleDefinition } from '../domain/PuzzleDefinition'

export interface PreparedPracticeExercise {
  readonly techniqueId: TechniqueId
  readonly targetStep: LogicalStep
  readonly initialState: GameSessionPersistence
}

export class PracticePuzzlePreparation {
  private readonly solver: Pick<LogicalSolver, 'solve'>

  public constructor(solver: Pick<LogicalSolver, 'solve'> = new LogicalSolver()) {
    this.solver = solver
  }

  public prepare(
    puzzle: PuzzleDefinition,
    techniqueId: TechniqueId,
  ): PreparedPracticeExercise {
    const trace = this.solver.solve(puzzle.givens).steps
    const targetIndex = trace.findIndex((step) => step.techniqueId === techniqueId)
    if (targetIndex < 0) {
      throw new Error(`${techniqueId} is not available in this puzzle's logical trace.`)
    }

    const board = new LogicalBoard(puzzle.givens)
    const priorEliminations: CandidateChange[] = []
    trace.slice(0, targetIndex).forEach((step) => {
      priorEliminations.push(...step.eliminations)
      board.apply(step)
    })
    const values = board.toGrid().getValues()

    return {
      techniqueId,
      targetStep: trace[targetIndex],
      initialState: {
        values,
        notes: values.map((value, cellIndex) => value === SUDOKU.emptyCell
          ? [...board.getCandidates(cellIndex)].sort((first, second) => first - second)
          : []),
        candidateEliminations: priorEliminations,
        candidateColorMarks: [],
        mistakes: 0,
        hintsUsed: 0,
        viewedHintKeys: [],
        undoStack: [],
        redoStack: [],
      },
    }
  }
}