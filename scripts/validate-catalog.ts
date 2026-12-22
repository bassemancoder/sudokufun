import { readFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'
import {
  CATALOG,
  DIFFICULTIES,
  DIFFICULTY_PREFIX,
  type Difficulty,
} from '../src/constants.js'
import {
  catalogManifestSchema,
  catalogShardSchema,
  practiceIndexSchema,
  type CatalogManifest,
} from '../src/data/catalogSchemas.js'
import type { TechniqueId } from '@sudokufun/core/logic'
import { DifficultyProfilePolicy } from '../src/domain/generator/DifficultyProfilePolicy.js'
import { CatalogPuzzleValidator } from './catalog-puzzle-validator.js'
import {
  getCatalogTechniqueFamily,
  type BalancedCatalogDifficulty,
} from './catalog-technique-families.js'
import type {
  CatalogValidationItem,
  CatalogValidationRequest,
  CatalogValidationResponse,
} from './catalog-validation-protocol.js'

const MAXIMUM_VALIDATION_WORKERS = 4
const VALIDATION_BATCH_SIZE = 16
const MAXIMUM_PUZZLES_PER_WORKER = 512
const PROGRESS_INTERVAL = 500

class CatalogValidationOptions {
  public readonly inputPath: string
  public readonly workerCount: number
  public readonly full: boolean
  public readonly limit: number | null

  public constructor(argumentsList: readonly string[]) {
    const inputIndex = argumentsList.indexOf('--input')
    const workerIndex = argumentsList.indexOf('--workers')
    const limitIndex = argumentsList.indexOf('--limit')
    this.inputPath = inputIndex < 0
      ? join(process.cwd(), 'public', 'catalog')
      : join(process.cwd(), argumentsList[inputIndex + 1] ?? '')
    this.workerCount = workerIndex < 0
      ? Math.min(MAXIMUM_VALIDATION_WORKERS, availableParallelism())
      : Number.parseInt(argumentsList[workerIndex + 1] ?? '', 10)
    if (!Number.isInteger(this.workerCount) || this.workerCount < 1) {
      throw new Error('Validation worker count must be a positive integer.')
    }
    this.full = argumentsList.includes('--full')
    this.limit = limitIndex < 0
      ? null
      : Number.parseInt(argumentsList[limitIndex + 1] ?? '', 10)
    if (this.limit !== null && (!Number.isInteger(this.limit) || this.limit < 1)) {
      throw new Error('Validation limit must be a positive integer.')
    }
  }
}

class CatalogValidationPool {
  private readonly workerCount: number
  private nextRequestId = 1

  public constructor(workerCount: number) {
    this.workerCount = workerCount
  }

  public async validate(items: readonly CatalogValidationItem[]): Promise<void> {
    const batches = Array.from(
      { length: Math.ceil(items.length / VALIDATION_BATCH_SIZE) },
      (_, index) => items.slice(
        index * VALIDATION_BATCH_SIZE,
        (index + 1) * VALIDATION_BATCH_SIZE,
      ),
    )
    let nextBatch = 0
    let validatedCount = 0
    let nextProgress = PROGRESS_INTERVAL
    await Promise.all(Array.from({ length: this.workerCount }, async () => {
      let worker = this.createWorker()
      let puzzlesValidatedByWorker = 0
      let workerHealthy = true
      try {
        while (nextBatch < batches.length) {
          const batch = batches[nextBatch]
          nextBatch += 1
          let response: CatalogValidationResponse
          try {
            response = await this.runBatch(worker, batch)
          } catch (error) {
            workerHealthy = false
            throw error
          }
          validatedCount += response.validatedCount
          puzzlesValidatedByWorker += response.validatedCount
          if (validatedCount >= nextProgress) {
            console.log(`Validated ${validatedCount}/${items.length} puzzles.`)
            nextProgress += PROGRESS_INTERVAL
          }
          if (
            puzzlesValidatedByWorker >= MAXIMUM_PUZZLES_PER_WORKER &&
            nextBatch < batches.length
          ) {
            await this.closeWorker(worker)
            worker = this.createWorker()
            puzzlesValidatedByWorker = 0
          }
        }
      } finally {
        if (workerHealthy) await this.closeWorker(worker)
        else await worker.terminate()
      }
    }))
  }

  private createWorker(): Worker {
    return new Worker(new URL('./catalog-validation-worker.ts', import.meta.url))
  }

  private closeWorker(worker: Worker): Promise<void> {
    return new Promise((resolve, reject) => {
      const onError = (error: Error): void => {
        worker.removeListener('exit', onExit)
        reject(error)
      }
      const onExit = (code: number): void => {
        worker.removeListener('error', onError)
        if (code === 0) resolve()
        else reject(new Error(`Catalog validation worker exited with code ${code}.`))
      }
      worker.once('error', onError)
      worker.once('exit', onExit)
      worker.postMessage({ requestId: 0, items: [], shutdown: true } satisfies CatalogValidationRequest)
    })
  }

  private runBatch(
    worker: Worker,
    items: readonly CatalogValidationItem[],
  ): Promise<CatalogValidationResponse> {
    const request: CatalogValidationRequest = { requestId: this.nextRequestId, items }
    this.nextRequestId += 1
    return new Promise((resolve, reject) => {
      const onError = (error: Error): void => {
        worker.removeListener('message', onMessage)
        reject(error)
      }
      const onMessage = (response: CatalogValidationResponse): void => {
        worker.removeListener('error', onError)
        if (response.requestId !== request.requestId) return
        if (response.error !== undefined) reject(new Error(response.error))
        else resolve(response)
      }
      worker.once('error', onError)
      worker.once('message', onMessage)
      worker.postMessage(request)
    })
  }
}

class CatalogValidator {
  private readonly root: string
  private readonly workerCount: number
  private readonly puzzleValidator = new CatalogPuzzleValidator()
  private readonly difficultyProfilePolicy = new DifficultyProfilePolicy()
  private readonly full: boolean
  private readonly limit: number | null

  public constructor(root: string, workerCount: number, full: boolean, limit: number | null) {
    this.root = root
    this.workerCount = workerCount
    this.full = full
    this.limit = limit
  }

  public async validate(): Promise<void> {
    const manifest = catalogManifestSchema.parse(await this.readJson('manifest.json'))
    const seenGivens = new Set<string>()
    const hardestHistograms = this.createDifficultyHistograms()
    const stepHistograms = this.createDifficultyHistograms()
    const featuredTechniqueHistograms = this.createDifficultyHistograms()
    const featuredFamilyHistograms = Object.fromEntries(
      DIFFICULTIES.map((difficulty) => [difficulty, {} as Record<string, number>]),
    ) as Record<Difficulty, Record<string, number>>
    const validationItems: CatalogValidationItem[] = []
    const expectedPracticeIndex: Partial<Record<TechniqueId, string[]>> = {}
    const difficultyProfileSummaries = Object.fromEntries(DIFFICULTIES.map((difficulty) => [
      difficulty,
      {
        tierStepHistogram: {} as Record<string, number>,
        distinctTierTechniqueHistogram: {} as Record<string, number>,
      },
    ])) as Record<Difficulty, {
      tierStepHistogram: Record<string, number>
      distinctTierTechniqueHistogram: Record<string, number>
    }>
    const requireFeaturedTechnique = manifest.catalogId === CATALOG.id
    let validatedCount = 0

    for (const difficulty of DIFFICULTIES) {
      let difficultyPuzzleIndex = 0
      const pageCount = Math.ceil(manifest.counts[difficulty] / manifest.pageSize)
      for (let page = 1; page <= pageCount; page += 1) {
        const shard = catalogShardSchema.parse(
          await this.readJson(join(difficulty, `page-${page}.json`)),
        )
        if (shard.difficulty !== difficulty || shard.page !== page) {
          throw new Error(`${difficulty} page ${page} has mismatched metadata.`)
        }

        for (const puzzle of shard.puzzles) {
          difficultyPuzzleIndex += 1
          if (seenGivens.has(puzzle.givens)) {
            throw new Error('Duplicate puzzle givens found in the catalog.')
          }
          seenGivens.add(puzzle.givens)
          this.puzzleValidator.validateStructure(
            puzzle,
            difficulty,
            requireFeaturedTechnique,
          )
          const profile = this.difficultyProfilePolicy.getProfile(
            difficulty,
            puzzle.techniqueHistogram,
          )
          this.incrementCount(
            difficultyProfileSummaries[difficulty].tierStepHistogram,
            profile.tierStepCount,
          )
          this.incrementCount(
            difficultyProfileSummaries[difficulty].distinctTierTechniqueHistogram,
            profile.distinctTierTechniqueCount,
          )
          this.increment(hardestHistograms[difficulty], puzzle.hardestTechniqueId, 1)
          for (const [techniqueId, count] of Object.entries(puzzle.techniqueHistogram)) {
            this.increment(stepHistograms[difficulty], techniqueId as TechniqueId, count)
          }
          if (puzzle.featuredTechniqueId !== undefined) {
            this.increment(featuredTechniqueHistograms[difficulty], puzzle.featuredTechniqueId, 1)
            const codes = expectedPracticeIndex[puzzle.featuredTechniqueId] ?? []
            codes.push(
              `${DIFFICULTY_PREFIX[difficulty]}-${String(difficultyPuzzleIndex).padStart(5, '0')}`,
            )
            expectedPracticeIndex[puzzle.featuredTechniqueId] = codes
            const family = getCatalogTechniqueFamily(
              difficulty as BalancedCatalogDifficulty,
              puzzle.featuredTechniqueId,
            )
            if (family !== null) {
              featuredFamilyHistograms[difficulty][family.id] =
                (featuredFamilyHistograms[difficulty][family.id] ?? 0) + 1
            }
          }
          validatedCount += 1
          if (this.full) {
            validationItems.push({
              difficulty,
              puzzleIndex: validatedCount,
              puzzle,
              requireFeaturedTechnique,
            })
          }
        }
      }
    }

    const expectedCount = Object.values(manifest.counts).reduce((total, count) => total + count, 0)
    if (validatedCount !== expectedCount) {
      throw new Error(`Expected ${expectedCount} puzzles but validated ${validatedCount}.`)
    }
    this.assertManifestHistograms(manifest, hardestHistograms, stepHistograms)
    this.assertFeaturedHistograms(
      manifest,
      featuredTechniqueHistograms,
      featuredFamilyHistograms,
      requireFeaturedTechnique,
    )
    this.assertDifficultyProfileSummaries(manifest, difficultyProfileSummaries)
    if (requireFeaturedTechnique) {
      await this.validatePracticeIndex(manifest, expectedPracticeIndex)
    }
    if (this.full) {
      await this.validateFully(validationItems, manifest.catalogId)
      return
    }
    console.log(`Validated ${validatedCount} catalog records from ${manifest.catalogId}.`)
  }

  private async validateFully(
    validationItems: readonly CatalogValidationItem[],
    catalogId: string,
  ): Promise<void> {
    const items = this.limit === null
      ? validationItems
      : validationItems.slice(0, this.limit)
    console.log(`Full-validating ${items.length} puzzles with ${this.workerCount} workers.`)
    await new CatalogValidationPool(this.workerCount).validate(items)
    const scope = items.length === validationItems.length ? 'catalog' : 'sample'
    console.log(`Full-validated ${items.length} puzzles from ${scope} ${catalogId}.`)
  }

  private createDifficultyHistograms(): Record<Difficulty, Partial<Record<TechniqueId, number>>> {
    return Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, {}])) as
      Record<Difficulty, Partial<Record<TechniqueId, number>>>
  }

  private assertManifestHistograms(
    manifest: CatalogManifest,
    hardestHistograms: Record<Difficulty, Partial<Record<TechniqueId, number>>>,
    stepHistograms: Record<Difficulty, Partial<Record<TechniqueId, number>>>,
  ): void {
    for (const difficulty of DIFFICULTIES) {
      this.assertHistogram(
        manifest.hardestTechniqueHistograms[difficulty],
        hardestHistograms[difficulty],
        `${difficulty} hardest-technique`,
      )
      this.assertHistogram(
        manifest.stepTechniqueHistograms[difficulty],
        stepHistograms[difficulty],
        `${difficulty} step-technique`,
      )
    }
  }

  private assertFeaturedHistograms(
    manifest: CatalogManifest,
    techniqueHistograms: Record<Difficulty, Partial<Record<TechniqueId, number>>>,
    familyHistograms: Record<Difficulty, Record<string, number>>,
    required: boolean,
  ): void {
    if (!required && manifest.featuredTechniqueHistograms === undefined) return
    if (
      manifest.featuredTechniqueHistograms === undefined ||
      manifest.featuredFamilyHistograms === undefined
    ) throw new Error('Active catalog manifest is missing featured histograms.')
    for (const difficulty of DIFFICULTIES) {
      this.assertHistogram(
        manifest.featuredTechniqueHistograms[difficulty],
        techniqueHistograms[difficulty],
        `${difficulty} featured-technique`,
      )
      this.assertHistogram(
        manifest.featuredFamilyHistograms[difficulty],
        familyHistograms[difficulty],
        `${difficulty} featured-family`,
      )
    }
  }

  private async validatePracticeIndex(
    manifest: CatalogManifest,
    expected: Readonly<Partial<Record<TechniqueId, readonly string[]>>>,
  ): Promise<void> {
    const practiceIndex = practiceIndexSchema.parse(
      await this.readJson('practice-index.json'),
    )
    if (practiceIndex.catalogId !== manifest.catalogId) {
      throw new Error('Practice index catalog ID does not match the manifest.')
    }
    if (practiceIndex.techniqueVersion !== manifest.techniqueVersion) {
      throw new Error('Practice index technique version does not match the manifest.')
    }
    if (
      JSON.stringify(normalizePracticeIndex(practiceIndex.puzzlesByTechnique)) !==
      JSON.stringify(normalizePracticeIndex(expected))
    ) throw new Error('Practice index does not match featured catalog records.')
  }

  private assertDifficultyProfileSummaries(
    manifest: CatalogManifest,
    actual: Record<Difficulty, {
      tierStepHistogram: Record<string, number>
      distinctTierTechniqueHistogram: Record<string, number>
    }>,
  ): void {
    if (manifest.difficultyProfileSummaries === undefined) {
      throw new Error('Active catalog manifest is missing difficulty profile summaries.')
    }
    for (const difficulty of DIFFICULTIES) {
      const expected = manifest.difficultyProfileSummaries[difficulty]
      const requirement = this.difficultyProfilePolicy.getRequirement(difficulty)
      if (
        expected.minimumTierSteps !== requirement.minimumTierSteps ||
        expected.minimumDistinctTierTechniques !== requirement.minimumDistinctTierTechniques
      ) throw new Error(`${difficulty} difficulty profile requirements do not match.`)
      this.assertHistogram(
        expected.tierStepHistogram,
        actual[difficulty].tierStepHistogram,
        `${difficulty} tier-step`,
      )
      this.assertHistogram(
        expected.distinctTierTechniqueHistogram,
        actual[difficulty].distinctTierTechniqueHistogram,
        `${difficulty} distinct-tier-technique`,
      )
    }
  }

  private incrementCount(histogram: Record<string, number>, value: number): void {
    const key = String(value)
    histogram[key] = (histogram[key] ?? 0) + 1
  }

  private increment(
    histogram: Partial<Record<TechniqueId, number>>,
    techniqueId: TechniqueId,
    count: number,
  ): void {
    histogram[techniqueId] = (histogram[techniqueId] ?? 0) + count
  }

  private assertHistogram<Key extends string>(
    expected: Readonly<Partial<Record<Key, number>>>,
    actual: Readonly<Partial<Record<Key, number>>>,
    label: string,
  ): void {
    const normalize = (histogram: Readonly<Partial<Record<Key, number>>>) =>
      Object.entries(histogram)
        .filter(([, count]) => count !== 0)
        .sort(([first], [second]) => first.localeCompare(second))
    if (JSON.stringify(normalize(expected)) !== JSON.stringify(normalize(actual))) {
      throw new Error(`${label} histogram does not match replayed traces.`)
    }
  }

  private async readJson(relativePath: string): Promise<unknown> {
    return JSON.parse(await readFile(join(this.root, relativePath), 'utf8'))
  }
}

function normalizePracticeIndex(
  index: Readonly<Partial<Record<TechniqueId, readonly string[]>>>,
) {
  return Object.entries(index)
    .filter(([, codes]) => codes.length > 0)
    .sort(([first], [second]) => first.localeCompare(second))
}

const options = new CatalogValidationOptions(process.argv.slice(2))
await new CatalogValidator(
  options.inputPath,
  options.workerCount,
  options.full,
  options.limit,
).validate()