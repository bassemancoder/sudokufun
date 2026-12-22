import { DIFFICULTIES, type Difficulty } from '../src/constants.js'
import type { CatalogPuzzle } from '../src/data/catalogSchemas.js'
import { SudokuGrid } from '@sudokufun/core/model'
import { DifficultyProfilePolicy } from '../src/domain/generator/DifficultyProfilePolicy.js'
import { LogicalDifficultyClassifier } from '@sudokufun/core/logic'
import { LogicalSolver } from '@sudokufun/core/logic'
import { LogicalStepVerifier } from '@sudokufun/core/logic'
import type { TechniqueId } from '@sudokufun/core/logic'
import { AlgorithmXSolver } from '@sudokufun/core/solver'
import { MrvSolver } from '@sudokufun/core/solver'
import {
  BALANCED_CATALOG_DIFFICULTIES,
  getCatalogTechniqueFamily,
  type BalancedCatalogDifficulty,
} from './catalog-technique-families.js'

export class CatalogPuzzleValidator {
  private readonly algorithmX = new AlgorithmXSolver()
  private readonly mrv = new MrvSolver()
  private readonly logical = new LogicalSolver()
  private readonly difficultyClassifier = new LogicalDifficultyClassifier()
  private readonly logicalVerifier = new LogicalStepVerifier()
  private readonly difficultyProfilePolicy = new DifficultyProfilePolicy()

  public validateStructure(
    puzzle: CatalogPuzzle,
    difficulty?: Difficulty,
    requireFeaturedTechnique = false,
  ): void {
    const givens = SudokuGrid.fromString(puzzle.givens)
    const expectedSolution = SudokuGrid.fromString(puzzle.solution)
    if (!expectedSolution.isComplete() || expectedSolution.hasConflicts()) {
      throw new Error('Catalog solution is not a complete valid Sudoku grid.')
    }
    givens.getValues().forEach((given, cellIndex) => {
      if (given !== 0 && given !== expectedSolution.getValue(cellIndex)) {
        throw new Error('Catalog givens do not agree with the stored solution.')
      }
    })
    this.assertRotationalSymmetry(givens)
    if (difficulty !== undefined) {
      this.validateDifficultyProfile(puzzle, difficulty)
      this.validateFeaturedTechnique(puzzle, difficulty, requireFeaturedTechnique)
    }
  }

  public validateFull(
    puzzle: CatalogPuzzle,
    difficulty: Difficulty,
    requireFeaturedTechnique = false,
  ): void {
    this.validateStructure(puzzle, difficulty, requireFeaturedTechnique)
    const givens = SudokuGrid.fromString(puzzle.givens)
    const expectedSolution = SudokuGrid.fromString(puzzle.solution)
    const algorithmXResult = this.algorithmX.solve(givens)
    const mrvResult = this.mrv.solve(givens)
    const logicalResult = this.logical.solve(givens)

    if (algorithmXResult.status !== 'unique' || mrvResult.status !== 'unique') {
      throw new Error('Catalog puzzle is not uniquely solvable.')
    }
    if (
      algorithmXResult.solution?.toString() !== expectedSolution.toString() ||
      mrvResult.solution?.toString() !== expectedSolution.toString()
    ) {
      throw new Error('Catalog solution does not match both exact solvers.')
    }
    if (!logicalResult.solved || this.difficultyClassifier.classify(logicalResult) !== difficulty) {
      throw new Error(`Catalog puzzle does not satisfy its ${difficulty} logical rating.`)
    }
    const difficultyIndex = DIFFICULTIES.indexOf(difficulty)
    if (
      difficulty !== 'impossible' &&
      difficultyIndex > 0 &&
      this.logical.solveThrough(givens, DIFFICULTIES[difficultyIndex - 1]).solved
    ) {
      throw new Error(`Catalog puzzle is solvable below its ${difficulty} strategy ceiling.`)
    }
    if (logicalResult.effortScore !== puzzle.effortScore) {
      throw new Error('Catalog effort score does not match the replayed trace.')
    }
    if (logicalResult.maximumChainDepth !== puzzle.maximumChainDepth) {
      throw new Error('Catalog maximum chain depth does not match the replayed trace.')
    }
    if (this.difficultyClassifier.getHardestTechniqueId(logicalResult) !== puzzle.hardestTechniqueId) {
      throw new Error('Catalog hardest technique does not match the replayed trace.')
    }
    this.assertHistogram(
      this.difficultyClassifier.getTechniqueHistogram(logicalResult),
      puzzle.techniqueHistogram,
    )
    const logicalSolution = this.logicalVerifier.verifyTrace(
      givens,
      expectedSolution,
      logicalResult.steps,
    )
    if (logicalSolution.toString() !== expectedSolution.toString()) {
      throw new Error('Logical trace does not finish on the certified solution.')
    }
  }

  private validateFeaturedTechnique(
    puzzle: CatalogPuzzle,
    difficulty: Difficulty,
    required: boolean,
  ): void {
    const balancedDifficulty = BALANCED_CATALOG_DIFFICULTIES.includes(
      difficulty as BalancedCatalogDifficulty,
    )
    if (!balancedDifficulty) {
      if (required && puzzle.featuredTechniqueId !== undefined) {
        throw new Error(`${difficulty} puzzles cannot have a featured technique.`)
      }
      return
    }
    if (puzzle.featuredTechniqueId === undefined) {
      if (required) throw new Error(`${difficulty} puzzle is missing its featured technique.`)
      return
    }
    const family = getCatalogTechniqueFamily(
      difficulty as BalancedCatalogDifficulty,
      puzzle.featuredTechniqueId,
    )
    if (family === null) {
      throw new Error('Featured technique does not belong to the puzzle difficulty.')
    }
    if ((puzzle.techniqueHistogram[puzzle.featuredTechniqueId] ?? 0) < 1) {
      throw new Error('Featured technique is not present in the puzzle trace.')
    }
  }

  private validateDifficultyProfile(puzzle: CatalogPuzzle, difficulty: Difficulty): void {
    if (this.difficultyProfilePolicy.accepts(difficulty, puzzle.techniqueHistogram)) return
    const profile = this.difficultyProfilePolicy.getProfile(
      difficulty,
      puzzle.techniqueHistogram,
    )
    throw new Error(
      `Catalog ${difficulty} puzzle has ${profile.tierStepCount} tier steps across ` +
      `${profile.distinctTierTechniqueCount} tier techniques and does not satisfy its profile.`,
    )
  }

  private assertHistogram(
    expected: Readonly<Partial<Record<TechniqueId, number>>>,
    actual: Readonly<Partial<Record<TechniqueId, number>>>,
  ): void {
    const normalize = (histogram: Readonly<Partial<Record<TechniqueId, number>>>) =>
      Object.entries(histogram)
        .filter(([, count]) => count !== 0)
        .sort(([first], [second]) => first.localeCompare(second))
    if (JSON.stringify(normalize(expected)) !== JSON.stringify(normalize(actual))) {
      throw new Error('Puzzle step-technique histogram does not match replayed traces.')
    }
  }

  private assertRotationalSymmetry(givens: SudokuGrid): void {
    const values = givens.getValues()
    for (let cellIndex = 0; cellIndex < values.length; cellIndex += 1) {
      const oppositeIndex = values.length - 1 - cellIndex
      if ((values[cellIndex] === 0) !== (values[oppositeIndex] === 0)) {
        throw new Error('Catalog puzzle does not have rotational clue symmetry.')
      }
    }
  }
}