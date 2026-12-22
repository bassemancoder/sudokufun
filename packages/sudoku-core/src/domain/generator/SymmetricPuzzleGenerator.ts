import { DIFFICULTIES, GENERATION, SUDOKU, type Difficulty } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { LogicalDifficultyClassifier } from '../logic/LogicalDifficultyClassifier'
import { LogicalSolver } from '../logic/LogicalSolver'
import { AlgorithmXSolver } from '../solver/AlgorithmXSolver'
import { MrvSolver } from '../solver/MrvSolver'
import type { GeneratedPuzzle } from './GeneratedPuzzle'
import { DifficultyProfilePolicy } from './DifficultyProfilePolicy'
import { SeededRandom } from './SeededRandom'
import { SolvedGridGenerator } from './SolvedGridGenerator'

export interface HarvestedPuzzle extends GeneratedPuzzle {
  readonly orbitOrdinal: number
}

export interface CatalogPuzzleSource {
  readonly givens: SudokuGrid
  readonly solution: SudokuGrid
}

export interface SymmetricPuzzleGeneratorOptions {
  readonly solvedGridGenerator?: SolvedGridGenerator
  readonly exactSolver?: AlgorithmXSolver
  readonly independentSolver?: MrvSolver
  readonly logicalSolver?: LogicalSolver
  readonly difficultyClassifier?: LogicalDifficultyClassifier
  readonly catalogLogicalSolver?: LogicalSolver
  readonly difficultyProfilePolicy?: DifficultyProfilePolicy
}

export class SymmetricPuzzleGenerator {
  private readonly solvedGridGenerator: SolvedGridGenerator
  private readonly exactSolver: AlgorithmXSolver
  private readonly independentSolver: MrvSolver
  private readonly logicalSolver: LogicalSolver
  private readonly catalogLogicalSolver: LogicalSolver
  private readonly difficultyClassifier: LogicalDifficultyClassifier
  private readonly difficultyProfilePolicy: DifficultyProfilePolicy

  public constructor(options: SymmetricPuzzleGeneratorOptions = {}) {
    this.solvedGridGenerator = options.solvedGridGenerator ?? new SolvedGridGenerator()
    this.exactSolver = options.exactSolver ?? new AlgorithmXSolver()
    this.independentSolver = options.independentSolver ?? new MrvSolver()
    this.logicalSolver = options.logicalSolver ?? LogicalSolver.createLegacySolver()
    this.catalogLogicalSolver = options.catalogLogicalSolver ?? new LogicalSolver()
    this.difficultyClassifier = options.difficultyClassifier ??
      new LogicalDifficultyClassifier()
    this.difficultyProfilePolicy = options.difficultyProfilePolicy ??
      new DifficultyProfilePolicy()
  }

  public generate(difficulty: Difficulty, startingSeed: bigint): GeneratedPuzzle {
    for (let attempt = 0; attempt < GENERATION.maximumAttemptsPerPuzzle; attempt += 1) {
      const seed = startingSeed + BigInt(attempt)
      const generated = this.tryGenerate(difficulty, seed)
      if (generated !== null) return generated
    }
    throw new Error(`Unable to generate a ${difficulty} puzzle within the attempt limit.`)
  }

  public generateForSeed(difficulty: Difficulty, seed: bigint): GeneratedPuzzle | null {
    return this.tryGenerate(difficulty, seed)
  }

  public harvestForSeed(
    difficulties: readonly Difficulty[],
    seed: bigint,
  ): readonly HarvestedPuzzle[] {
    const targetDifficulties = new Set(difficulties)
    if (targetDifficulties.size === 0) return []
    const random = new SeededRandom(seed)
    const solution = this.solvedGridGenerator.generate(random)
    const values = [...solution.getValues()]
    const orbits = random.shuffle(this.createRotationalOrbits())
    const maximumClues = Math.max(
      ...difficulties.map((difficulty) => GENERATION.maximumCluesByDifficulty[difficulty]),
    )
    const harvested = new Map<Difficulty, HarvestedPuzzle>()

    for (let orbitOrdinal = 0; orbitOrdinal < orbits.length; orbitOrdinal += 1) {
      const orbit = orbits[orbitOrdinal]
      if (this.countClues(values) - orbit.length < GENERATION.clueFloor) continue
      const previousValues = orbit.map((cellIndex) => values[cellIndex])
      orbit.forEach((cellIndex) => { values[cellIndex] = SUDOKU.emptyCell })
      const candidate = new SudokuGrid(values)
      if (this.exactSolver.solve(candidate).status !== 'unique') {
        orbit.forEach((cellIndex, index) => { values[cellIndex] = previousValues[index] })
        continue
      }
      if (this.countClues(values) > maximumClues) continue

      const rating = this.catalogLogicalSolver.solve(candidate)
      if (!rating.solved) continue
      const difficulty = this.difficultyClassifier.classify(rating)
      if (
        !targetDifficulties.has(difficulty) ||
        this.countClues(values) > GENERATION.maximumCluesByDifficulty[difficulty]
      ) continue
      const puzzle = this.createHarvestedPuzzle(candidate, solution, rating, seed, orbitOrdinal)
      if (!this.difficultyProfilePolicy.accepts(difficulty, puzzle.techniqueHistogram)) continue
      const existing = harvested.get(difficulty)
      if (existing === undefined || this.isPreferredHarvest(puzzle, existing)) {
        harvested.set(difficulty, puzzle)
      }
    }
    return [...harvested.values()].sort(
      (first, second) => DIFFICULTIES.indexOf(first.difficulty) -
        DIFFICULTIES.indexOf(second.difficulty),
    )
  }

  public rateCatalogPuzzle(
    source: CatalogPuzzleSource,
    seed: bigint,
    orbitOrdinal = 0,
  ): HarvestedPuzzle | null {
    const rating = this.catalogLogicalSolver.solve(source.givens)
    if (!rating.solved) return null
    return this.createHarvestedPuzzle(
      source.givens,
      source.solution,
      rating,
      seed,
      orbitOrdinal,
    )
  }

  public transformCatalogPuzzle(
    source: CatalogPuzzleSource,
    seed: bigint,
    variantOrdinal: number,
  ): HarvestedPuzzle | null {
    const random = new SeededRandom(seed + BigInt(variantOrdinal))
    const rowOrder = this.createRotationalUnitOrder(random)
    const columnOrder = this.createRotationalUnitOrder(random)
    const digitOrder = random.shuffle([...SUDOKU.digits])
    const transpose = random.nextInt(2) === 1
    const transform = (grid: SudokuGrid): SudokuGrid => new SudokuGrid(
      Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) => {
        const row = Math.floor(cellIndex / SUDOKU.size)
        const column = cellIndex % SUDOKU.size
        const sourceRow = transpose ? columnOrder[column] : rowOrder[row]
        const sourceColumn = transpose ? rowOrder[row] : columnOrder[column]
        const value = grid.getValue(sourceRow * SUDOKU.size + sourceColumn)
        return value === SUDOKU.emptyCell ? value : digitOrder[value - 1]
      }),
    )
    return this.rateCatalogPuzzle(
      { givens: transform(source.givens), solution: transform(source.solution) },
      seed,
      variantOrdinal,
    )
  }

  private tryGenerate(difficulty: Difficulty, seed: bigint): GeneratedPuzzle | null {
    const random = new SeededRandom(seed)
    const solution = this.solvedGridGenerator.generate(random)
    const values = [...solution.getValues()]
    const orbits = random.shuffle(this.createRotationalOrbits())

    for (const orbit of orbits) {
      if (this.countClues(values) - orbit.length < GENERATION.clueFloor) continue
      const previousValues = orbit.map((cellIndex) => values[cellIndex])
      orbit.forEach((cellIndex) => { values[cellIndex] = SUDOKU.emptyCell })
      const candidate = new SudokuGrid(values)
      if (this.exactSolver.solve(candidate).status !== 'unique') {
        orbit.forEach((cellIndex, index) => { values[cellIndex] = previousValues[index] })
        continue
      }

      const rated = this.rateCandidate(candidate, solution, difficulty, seed)
      if (rated !== null) return rated
    }
    return null
  }

  private rateCandidate(
    givens: SudokuGrid,
    solution: SudokuGrid,
    difficulty: Difficulty,
    seed: bigint,
  ): GeneratedPuzzle | null {
    if (this.countClues(givens.getValues()) > GENERATION.maximumCluesByDifficulty[difficulty]) {
      return null
    }
    // Strategies are registered in non-decreasing difficulty order, so capping the solver at the
    // target tier yields the same trace as an uncapped solve while skipping above-tier strategies.
    const previousDifficulty = this.getPreviousDifficulty(difficulty)
    if (
      previousDifficulty !== null &&
      this.logicalSolver.solveThrough(givens, previousDifficulty).solved
    ) return null
    const rating = this.logicalSolver.solveThrough(givens, difficulty)
    if (!rating.solved || this.difficultyClassifier.classify(rating) !== difficulty) return null
    const independent = this.independentSolver.solve(givens)
    if (independent.status !== 'unique' || independent.solution?.toString() !== solution.toString()) {
      throw new Error('Independent solver rejected an accepted generated puzzle.')
    }
    return {
      givens,
      solution,
      difficulty,
      effortScore: rating.effortScore,
      hardestTechniqueId: this.difficultyClassifier.getHardestTechniqueId(rating),
      maximumChainDepth: rating.maximumChainDepth,
      techniqueHistogram: this.difficultyClassifier.getTechniqueHistogram(rating),
      seed,
    }
  }

  private createRotationalOrbits(): number[][] {
    const orbits: number[][] = []
    for (let cellIndex = 0; cellIndex <= Math.floor(SUDOKU.cellCount / 2); cellIndex += 1) {
      const opposite = SUDOKU.cellCount - 1 - cellIndex
      orbits.push(cellIndex === opposite ? [cellIndex] : [cellIndex, opposite])
    }
    return orbits
  }

  private countClues(values: readonly number[]): number {
    return values.filter((value) => value !== SUDOKU.emptyCell).length
  }

  private createHarvestedPuzzle(
    givens: SudokuGrid,
    solution: SudokuGrid,
    rating: ReturnType<LogicalSolver['solve']>,
    seed: bigint,
    orbitOrdinal: number,
  ): HarvestedPuzzle {
    return {
      givens,
      solution,
      difficulty: this.difficultyClassifier.classify(rating),
      effortScore: rating.effortScore,
      hardestTechniqueId: this.difficultyClassifier.getHardestTechniqueId(rating),
      maximumChainDepth: rating.maximumChainDepth,
      techniqueHistogram: this.difficultyClassifier.getTechniqueHistogram(rating),
      seed,
      orbitOrdinal,
    }
  }

  private isPreferredHarvest(candidate: HarvestedPuzzle, existing: HarvestedPuzzle): boolean {
    const requirement = this.difficultyProfilePolicy.getRequirement(candidate.difficulty)
    if (
      requirement.minimumTierSteps === 0 &&
      requirement.minimumDistinctTierTechniques === 0
    ) return false
    const candidateProfile = this.difficultyProfilePolicy.getProfile(
      candidate.difficulty,
      candidate.techniqueHistogram,
    )
    const existingProfile = this.difficultyProfilePolicy.getProfile(
      existing.difficulty,
      existing.techniqueHistogram,
    )
    return candidateProfile.distinctTierTechniqueCount > existingProfile.distinctTierTechniqueCount ||
      (
        candidateProfile.distinctTierTechniqueCount === existingProfile.distinctTierTechniqueCount &&
        candidateProfile.tierStepCount > existingProfile.tierStepCount
      ) ||
      (
        candidateProfile.distinctTierTechniqueCount === existingProfile.distinctTierTechniqueCount &&
        candidateProfile.tierStepCount === existingProfile.tierStepCount &&
        candidate.effortScore > existing.effortScore
      )
  }

  private createRotationalUnitOrder(random: SeededRandom): number[] {
    const order = Array.from({ length: SUDOKU.size }, (_, index) => index)
    const outerOffsets = random.shuffle([0, 1, 2])
    const outerGroupOffset = random.nextInt(2) * SUDOKU.boxSize * 2
    for (let index = 0; index < SUDOKU.boxSize; index += 1) {
      const source = outerGroupOffset + outerOffsets[index]
      order[index] = source
      order[SUDOKU.size - 1 - index] = SUDOKU.size - 1 - source
    }
    if (random.nextInt(2) === 1) {
      order[3] = 5
      order[5] = 3
    }
    return order
  }

  private getPreviousDifficulty(difficulty: Difficulty): Difficulty | null {
    if (difficulty === 'impossible') return null
    const difficultyIndex = DIFFICULTIES.indexOf(difficulty)
    return difficultyIndex > 0 ? DIFFICULTIES[difficultyIndex - 1] : null
  }
}