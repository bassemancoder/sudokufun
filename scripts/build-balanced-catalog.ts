import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import {
  CATALOG,
  DIFFICULTIES,
  DIFFICULTY_PREFIX,
  GENERATION,
  TECHNIQUE_CATALOG_VERSION,
  type Difficulty,
} from '../src/constants.js'
import {
  catalogManifestSchema,
  catalogShardSchema,
  type CatalogPuzzle,
} from '../src/data/catalogSchemas.js'
import type { TechniqueId } from '@sudokufun/core/logic'
import { DifficultyProfilePolicy } from '../src/domain/generator/DifficultyProfilePolicy.js'
import {
  selectFairCatalogCandidates,
  type FairCatalogCandidate,
} from './catalog-fair-selector.js'
import {
  BALANCED_CATALOG_DIFFICULTIES,
  getCatalogTechniqueFamily,
  getCatalogTechniqueFamilies,
  type BalancedCatalogDifficulty,
  type CatalogTechniqueFamilyId,
} from './catalog-technique-families.js'
import type {
  CatalogPuzzleSourceData,
  GeneratedPuzzleData,
  GenerationBatchRequest,
} from './catalog-generation-worker.js'
import { CatalogWorkerPool } from './catalog-worker-pool.js'

type TechniqueHistogram = Partial<Record<TechniqueId, number>>
type FamilyHistogram = Partial<Record<CatalogTechniqueFamilyId, number>>

interface CatalogCandidate extends GeneratedPuzzleData, FairCatalogCandidate {}

interface CatalogRecord extends CatalogPuzzle {
  readonly featuredTechniqueId?: TechniqueId
}

const FINAL_COUNTS: Readonly<Record<Difficulty, number>> = {
  entry: 2_000,
  easy: 2_000,
  medium: 2_250,
  hard: 2_250,
  expert: 1_050,
  master: 300,
  impossible: 150,
}

const DEFAULT_MAXIMUM_WORKERS = 16
const DEFAULT_RERATE_BATCH_SIZE = 32
const DEFAULT_TRANSFORMS_PER_PARENT = 4
const HARVEST_BATCH_SIZE = 8
const MAXIMUM_FRESH_HARVEST_SECONDS = 90
const MAXIMUM_MEDIUM_VARIANTS_PER_SEED = 5
const MAXIMUM_TRANSFORM_ROUNDS = 12
const DEFAULT_RESERVE_FACTOR = 1.15
const DEFAULT_GENERATION_SECONDS = 600
const PILOT_SCALE = 0.1
const SOURCE_SEED_WIDTH = 20

class BalancedCatalogOptions {
  public readonly inputPath: string
  public readonly outputPath: string
  public readonly workerCount: number
  public readonly reserveFactor: number
  public readonly maximumSeconds: number
  public readonly scale: number

  public constructor(argumentsList: readonly string[]) {
    const pilot = argumentsList.includes('--pilot')
    this.inputPath = resolve(this.readText(argumentsList, '--input', join('public', 'catalog')))
    this.outputPath = resolve(this.readText(
      argumentsList,
      '--output',
      pilot ? join('.artifacts', `${CATALOG.id}-pilot`) : join('public', 'catalog'),
    ))
    this.workerCount = this.readInteger(
      argumentsList,
      '--workers',
      Math.min(Math.max(availableParallelism() - 1, 1), DEFAULT_MAXIMUM_WORKERS),
    )
    this.reserveFactor = this.readNumber(argumentsList, '--reserve-factor', DEFAULT_RESERVE_FACTOR)
    this.maximumSeconds = this.readNumber(
      argumentsList,
      '--maximum-seconds',
      DEFAULT_GENERATION_SECONDS,
    )
    this.scale = pilot ? PILOT_SCALE : this.readNumber(argumentsList, '--scale', 1)
    if (this.workerCount < 1 || this.workerCount > DEFAULT_MAXIMUM_WORKERS) {
      throw new Error(`Workers must be between 1 and ${DEFAULT_MAXIMUM_WORKERS}.`)
    }
    if (this.scale <= 0 || this.scale > 1) throw new Error('Scale must be greater than 0 and at most 1.')
    if (this.reserveFactor < 1) throw new Error('Reserve factor must be at least 1.')
  }

  public getTargetCount(difficulty: Difficulty): number {
    return Math.max(1, Math.round(FINAL_COUNTS[difficulty] * this.scale))
  }

  private readText(argumentsList: readonly string[], name: string, fallback: string): string {
    return this.readOptional(argumentsList, name) ?? fallback
  }

  private readInteger(argumentsList: readonly string[], name: string, fallback: number): number {
    return Number.parseInt(this.readOptional(argumentsList, name) ?? String(fallback), 10)
  }

  private readNumber(argumentsList: readonly string[], name: string, fallback: number): number {
    return Number.parseFloat(this.readOptional(argumentsList, name) ?? String(fallback))
  }

  private readOptional(argumentsList: readonly string[], name: string): string | null {
    const index = argumentsList.indexOf(name)
    return index < 0 ? null : argumentsList[index + 1] ?? null
  }
}

class BalancedCatalogBuilder {
  private readonly pools = Object.fromEntries(
    DIFFICULTIES.map((difficulty) => [difficulty, new Map<string, CatalogCandidate>()]),
  ) as Record<Difficulty, Map<string, CatalogCandidate>>
  private readonly transformOrdinals = new Map<string, number>()
  private readonly startedAt = performance.now()
  private readonly options: BalancedCatalogOptions
  private readonly workers: CatalogWorkerPool
  private readonly difficultyProfilePolicy = new DifficultyProfilePolicy()

  public constructor(options: BalancedCatalogOptions) {
    this.options = options
    this.workers = new CatalogWorkerPool(options.workerCount)
  }

  public async run(): Promise<void> {
    try {
      const sourceRecords = await this.readSourceCatalog()
      const records = {} as Record<Difficulty, readonly CatalogRecord[]>
      records.entry = sourceRecords.entry.slice(0, this.options.getTargetCount('entry'))
      records.easy = sourceRecords.easy.slice(0, this.options.getTargetCount('easy'))

      await this.rerateCandidates(sourceRecords)
      await this.fillBalancedReserves()
      for (const difficulty of BALANCED_CATALOG_DIFFICULTIES) {
        records[difficulty] = this.selectBalancedRecords(difficulty)
      }
      for (const difficulty of ['master', 'impossible'] as const) {
        await this.fillUnbalancedTier(difficulty)
        records[difficulty] = this.getSortedPool(difficulty)
          .slice(0, this.options.getTargetCount(difficulty))
          .map(toCatalogRecord)
      }
      await this.writeCatalog(records)
      console.log(
        `Built ${sumCounts(records)} ${CATALOG.id} puzzles in ${this.elapsedSeconds().toFixed(2)}s.`,
      )
    } finally {
      await this.workers.close()
    }
  }

  private async readSourceCatalog(): Promise<Record<Difficulty, CatalogRecord[]>> {
    const manifest = catalogManifestSchema.parse(
      JSON.parse(await readFile(join(this.options.inputPath, 'manifest.json'), 'utf8')),
    )
    const records = {} as Record<Difficulty, CatalogRecord[]>
    for (const difficulty of DIFFICULTIES) {
      records[difficulty] = []
      const files = (await readdir(join(this.options.inputPath, difficulty)))
        .filter((file) => /^page-\d+\.json$/.test(file))
        .sort((first, second) => pageNumber(first) - pageNumber(second))
      for (const file of files) {
        const shard = catalogShardSchema.parse(
          JSON.parse(await readFile(join(this.options.inputPath, difficulty, file), 'utf8')),
        )
        records[difficulty].push(...shard.puzzles)
      }
      if (records[difficulty].length !== manifest.counts[difficulty]) {
        throw new Error(`${difficulty} source count does not match its manifest.`)
      }
    }
    return records
  }

  private async rerateCandidates(
    sourceRecords: Readonly<Record<Difficulty, readonly CatalogRecord[]>>,
  ): Promise<void> {
    const requests: GenerationBatchRequest[] = []
    for (const difficulty of ['medium', 'hard', 'expert', 'master', 'impossible'] as const) {
      const targetCount = this.options.getTargetCount(difficulty)
      const sourceLimit = Math.min(
        sourceRecords[difficulty].length,
        Math.ceil(targetCount * this.options.reserveFactor),
      )
      const sources = sourceRecords[difficulty]
        .filter((record) => this.difficultyProfilePolicy.accepts(
          difficulty,
          record.techniqueHistogram,
        ))
        .slice(0, sourceLimit)
        .map((record, index) => toSourceData(record, index))
      for (let offset = 0; offset < sources.length; offset += DEFAULT_RERATE_BATCH_SIZE) {
        requests.push({
          mode: 'rerate',
          puzzles: sources.slice(offset, offset + DEFAULT_RERATE_BATCH_SIZE),
        })
      }
    }
    this.addCandidates(await this.workers.run(requests))
    console.log(`Rerated source candidates in ${this.elapsedSeconds().toFixed(2)}s.`)
  }

  private async fillBalancedReserves(): Promise<void> {
    await this.harvestMissingReserves()
    for (let round = 0; round < MAXIMUM_TRANSFORM_ROUNDS; round += 1) {
      const requests = BALANCED_CATALOG_DIFFICULTIES.flatMap((difficulty) =>
        this.createBalancedTransformRequests(difficulty),
      )
      if (requests.length === 0) return
      this.assertWithinTimeBudget()
      const previousSize = this.getBalancedPoolSize()
      this.addCandidates(await this.workers.run(requests))
      console.log(
        `Expanded balanced pools (${this.formatBalancedPoolSizes()}) in ` +
        `${this.elapsedSeconds().toFixed(2)}s.`,
      )
      if (this.getBalancedPoolSize() === previousSize) break
    }
    for (const difficulty of BALANCED_CATALOG_DIFFICULTIES) {
      const targetCount = this.options.getTargetCount(difficulty)
      if (this.pools[difficulty].size < targetCount) {
        throw new Error(
          `${difficulty} candidate target was not reached ` +
          `(${this.pools[difficulty].size}/${targetCount}).`,
        )
      }
      if (this.pools[difficulty].size < this.getReserveCount(difficulty)) {
        console.log(
          `${difficulty} candidate reserve stopped at ` +
          `${this.pools[difficulty].size}/${this.getReserveCount(difficulty)}; ` +
          `${targetCount} qualified records are required.`,
        )
      }
    }
  }

  private async harvestMissingReserves(): Promise<void> {
    const harvestDeadline = Math.min(
      this.options.maximumSeconds,
      this.elapsedSeconds() + MAXIMUM_FRESH_HARVEST_SECONDS,
    )
    let nextSeed = BigInt(GENERATION.catalogSeed) +
      BigInt(DIFFICULTIES.length) * GENERATION.tierSeedStride
    while (this.elapsedSeconds() < harvestDeadline) {
      const missingDifficulties = BALANCED_CATALOG_DIFFICULTIES.filter((difficulty) =>
        this.pools[difficulty].size < this.getReserveCount(difficulty),
      )
      if (missingDifficulties.length === 0) return
      const requests = Array.from({ length: this.options.workerCount }, (_, index) => ({
        mode: 'harvest' as const,
        difficulties: missingDifficulties,
        startingSeed: (nextSeed + BigInt(index * HARVEST_BATCH_SIZE)).toString(),
        count: HARVEST_BATCH_SIZE,
      }))
      nextSeed += BigInt(this.options.workerCount * HARVEST_BATCH_SIZE)
      this.addCandidates(await this.workers.run(requests))
    }
    console.log(
      `Harvested fresh candidate reserves (${this.formatBalancedPoolSizes()}) in ` +
      `${this.elapsedSeconds().toFixed(2)}s.`,
    )
  }

  private createBalancedTransformRequests(
    difficulty: BalancedCatalogDifficulty,
  ): GenerationBatchRequest[] {
    const deficit = this.getReserveCount(difficulty) - this.pools[difficulty].size
    if (deficit <= 0) return []
    const candidates = this.getTransformableCandidates(difficulty)
    const parentCount = Math.min(
      candidates.length,
      Math.max(
        getCatalogTechniqueFamilies(difficulty).length,
        Math.ceil(deficit / DEFAULT_TRANSFORMS_PER_PARENT),
      ),
    )
    if (parentCount === 0) throw new Error(`No ${difficulty} candidates can seed transformations.`)
    const parents = selectFairCatalogCandidates(difficulty, candidates, parentCount)
    const baseCount = Math.floor(deficit / parents.length)
    let remainder = deficit % parents.length
    return parents.map(({ candidate }) => {
      const requestedCount = baseCount + (remainder > 0 ? 1 : 0)
      remainder -= remainder > 0 ? 1 : 0
      const count = Math.min(
        requestedCount,
        this.getRemainingSeedCapacity(difficulty, candidate.seed),
      )
      const startingVariant = this.nextTransformOrdinal(candidate.sourceKey, count)
      return {
        mode: 'transform' as const,
        source: toCandidateSourceData(candidate),
        startingVariant,
        count,
      }
    }).filter((request) => request.count > 0)
  }

  private async fillUnbalancedTier(difficulty: 'master' | 'impossible'): Promise<void> {
    const targetCount = this.options.getTargetCount(difficulty)
    const candidates = this.getSortedPool(difficulty)
    if (candidates.length >= targetCount) return
    if (candidates.length === 0) throw new Error(`No ${difficulty} candidates can seed transformations.`)
    const deficit = targetCount - candidates.length
    const requests = candidates.slice(0, Math.min(deficit, candidates.length)).map((candidate) => ({
      mode: 'transform' as const,
      source: toCandidateSourceData(candidate),
      startingVariant: this.nextTransformOrdinal(candidate.sourceKey, 1),
      count: 1,
    }))
    this.assertWithinTimeBudget()
    this.addCandidates(await this.workers.run(requests))
    if (this.pools[difficulty].size < targetCount) await this.fillUnbalancedTier(difficulty)
  }

  private selectBalancedRecords(difficulty: BalancedCatalogDifficulty): CatalogRecord[] {
    return selectFairCatalogCandidates(
      difficulty,
      this.getSortedPool(difficulty),
      this.options.getTargetCount(difficulty),
    ).map(({ candidate, featuredTechniqueId }) => ({
      ...toCatalogRecord(candidate),
      featuredTechniqueId,
    }))
  }

  private addCandidates(candidates: readonly GeneratedPuzzleData[]): void {
    for (const candidate of candidates) {
      if (!this.difficultyProfilePolicy.accepts(
        candidate.difficulty,
        candidate.techniqueHistogram,
      )) continue
      const existing = this.pools[candidate.difficulty].get(candidate.givens)
      if (
        existing === undefined &&
        this.getRemainingSeedCapacity(candidate.difficulty, candidate.seed) <= 0
      ) continue
      const sourceKey = candidateSourceKey(candidate)
      this.pools[candidate.difficulty].set(candidate.givens, {
        ...candidate,
        sourceKey,
        lineageKey: candidate.seed,
      })
    }
  }

  private getSortedPool(difficulty: Difficulty): CatalogCandidate[] {
    return [...this.pools[difficulty].values()].sort((first, second) =>
      first.sourceKey.localeCompare(second.sourceKey),
    )
  }

  private getTransformableCandidates(difficulty: BalancedCatalogDifficulty): CatalogCandidate[] {
    const seenSeeds = new Set<string>()
    return this.getSortedPool(difficulty).filter((candidate) => {
      if (
        seenSeeds.has(candidate.seed) ||
        this.getRemainingSeedCapacity(difficulty, candidate.seed) <= 0
      ) return false
      seenSeeds.add(candidate.seed)
      return true
    })
  }

  private getRemainingSeedCapacity(difficulty: Difficulty, seed: string): number {
    if (difficulty !== 'medium') return Number.MAX_SAFE_INTEGER
    const existingCount = [...this.pools[difficulty].values()]
      .filter((candidate) => candidate.seed === seed)
      .length
    return MAXIMUM_MEDIUM_VARIANTS_PER_SEED - existingCount
  }

  private getReserveCount(difficulty: BalancedCatalogDifficulty): number {
    return Math.ceil(this.options.getTargetCount(difficulty) * this.options.reserveFactor)
  }

  private formatBalancedPoolSizes(): string {
    return BALANCED_CATALOG_DIFFICULTIES
      .map((difficulty) => `${difficulty}: ${this.pools[difficulty].size}`)
      .join(', ')
  }

  private getBalancedPoolSize(): number {
    return BALANCED_CATALOG_DIFFICULTIES.reduce(
      (total, difficulty) => total + this.pools[difficulty].size,
      0,
    )
  }

  private nextTransformOrdinal(sourceKey: string, count: number): number {
    const next = this.transformOrdinals.get(sourceKey) ?? 1
    this.transformOrdinals.set(sourceKey, next + count)
    return next
  }

  private assertWithinTimeBudget(): void {
    if (this.elapsedSeconds() >= this.options.maximumSeconds) {
      throw new Error(`Catalog generation exceeded ${this.options.maximumSeconds}s.`)
    }
  }

  private elapsedSeconds(): number {
    return (performance.now() - this.startedAt) / 1_000
  }

  private async writeCatalog(
    records: Readonly<Record<Difficulty, readonly CatalogRecord[]>>,
  ): Promise<void> {
    await rm(this.options.outputPath, { recursive: true, force: true })
    for (const difficulty of DIFFICULTIES) {
      const pageCount = Math.ceil(records[difficulty].length / CATALOG.puzzlesPerShard)
      for (let page = 1; page <= pageCount; page += 1) {
        const startIndex = (page - 1) * CATALOG.puzzlesPerShard
        await writeJson(join(this.options.outputPath, difficulty, `page-${page}.json`), {
          difficulty,
          page,
          puzzles: records[difficulty].slice(
            startIndex,
            startIndex + CATALOG.puzzlesPerShard,
          ),
        })
      }
    }
    await writeJson(join(this.options.outputPath, 'manifest.json'), {
      catalogId: CATALOG.id,
      pageSize: CATALOG.puzzlesPerShard,
      techniqueVersion: TECHNIQUE_CATALOG_VERSION,
      counts: mapDifficulties((difficulty) => records[difficulty].length),
      hardestTechniqueHistograms: mapDifficulties((difficulty) =>
        techniqueHistogram(records[difficulty], (record) => record.hardestTechniqueId),
      ),
      stepTechniqueHistograms: mapDifficulties((difficulty) =>
        sumStepHistograms(records[difficulty]),
      ),
      featuredTechniqueHistograms: mapDifficulties((difficulty) =>
        techniqueHistogram(records[difficulty], (record) => record.featuredTechniqueId),
      ),
      featuredFamilyHistograms: mapDifficulties((difficulty) =>
        featuredFamilyHistogram(difficulty, records[difficulty]),
      ),
      difficultyProfileSummaries: mapDifficulties((difficulty) =>
        this.createDifficultyProfileSummary(difficulty, records[difficulty]),
      ),
    })
    await writeJson(
      join(this.options.outputPath, 'practice-index.json'),
      createPracticeIndex(records),
    )
  }

  private createDifficultyProfileSummary(
    difficulty: Difficulty,
    records: readonly CatalogRecord[],
  ) {
    const requirement = this.difficultyProfilePolicy.getRequirement(difficulty)
    const tierStepHistogram: Record<string, number> = {}
    const distinctTierTechniqueHistogram: Record<string, number> = {}
    for (const record of records) {
      const profile = this.difficultyProfilePolicy.getProfile(
        difficulty,
        record.techniqueHistogram,
      )
      incrementCount(tierStepHistogram, profile.tierStepCount)
      incrementCount(
        distinctTierTechniqueHistogram,
        profile.distinctTierTechniqueCount,
      )
    }
    return { ...requirement, tierStepHistogram, distinctTierTechniqueHistogram }
  }
}

function createPracticeIndex(
  records: Readonly<Record<Difficulty, readonly CatalogRecord[]>>,
) {
  const puzzlesByTechnique: Partial<Record<TechniqueId, string[]>> = {}
  for (const difficulty of DIFFICULTIES) {
    records[difficulty].forEach((record, offset) => {
      if (record.featuredTechniqueId === undefined) return
      const codes = puzzlesByTechnique[record.featuredTechniqueId] ?? []
      codes.push(
        `${DIFFICULTY_PREFIX[difficulty]}-${String(offset + 1).padStart(5, '0')}`,
      )
      puzzlesByTechnique[record.featuredTechniqueId] = codes
    })
  }
  return {
    catalogId: CATALOG.id,
    techniqueVersion: TECHNIQUE_CATALOG_VERSION,
    puzzlesByTechnique,
  }
}

function toSourceData(
  record: CatalogRecord,
  orbitOrdinal: number,
): CatalogPuzzleSourceData {
  return {
    givens: record.givens,
    solution: record.solution,
    seed: record.seed,
    orbitOrdinal,
  }
}

function toCandidateSourceData(candidate: CatalogCandidate): CatalogPuzzleSourceData {
  return {
    givens: candidate.givens,
    solution: candidate.solution,
    seed: candidate.seed,
    orbitOrdinal: candidate.orbitOrdinal,
  }
}

function toCatalogRecord(candidate: GeneratedPuzzleData): CatalogRecord {
  return {
    givens: candidate.givens,
    solution: candidate.solution,
    effortScore: candidate.effortScore,
    hardestTechniqueId: candidate.hardestTechniqueId,
    maximumChainDepth: candidate.maximumChainDepth,
    techniqueHistogram: candidate.techniqueHistogram,
    seed: candidate.seed,
  }
}

function candidateSourceKey(candidate: GeneratedPuzzleData): string {
  return `${candidate.seed.padStart(SOURCE_SEED_WIDTH, '0')}:${String(candidate.orbitOrdinal).padStart(5, '0')}:${candidate.givens}`
}

function pageNumber(file: string): number {
  return Number.parseInt(file.match(/\d+/)?.[0] ?? '0', 10)
}

function mapDifficulties<Value>(factory: (difficulty: Difficulty) => Value): Record<Difficulty, Value> {
  return Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, factory(difficulty)])) as
    Record<Difficulty, Value>
}

function techniqueHistogram(
  records: readonly CatalogRecord[],
  select: (record: CatalogRecord) => TechniqueId | undefined,
): TechniqueHistogram {
  const histogram: TechniqueHistogram = {}
  for (const record of records) {
    const techniqueId = select(record)
    if (techniqueId !== undefined) histogram[techniqueId] = (histogram[techniqueId] ?? 0) + 1
  }
  return histogram
}

function sumStepHistograms(records: readonly CatalogRecord[]): TechniqueHistogram {
  const histogram: TechniqueHistogram = {}
  for (const record of records) {
    for (const [techniqueId, count] of Object.entries(record.techniqueHistogram)) {
      const id = techniqueId as TechniqueId
      histogram[id] = (histogram[id] ?? 0) + count
    }
  }
  return histogram
}

function featuredFamilyHistogram(
  difficulty: Difficulty,
  records: readonly CatalogRecord[],
): FamilyHistogram {
  if (!BALANCED_CATALOG_DIFFICULTIES.includes(difficulty as BalancedCatalogDifficulty)) return {}
  const histogram: FamilyHistogram = {}
  for (const record of records) {
    if (record.featuredTechniqueId === undefined) continue
    const family = getCatalogTechniqueFamily(
      difficulty as BalancedCatalogDifficulty,
      record.featuredTechniqueId,
    )
    if (family !== null) histogram[family.id] = (histogram[family.id] ?? 0) + 1
  }
  return histogram
}

function sumCounts(records: Readonly<Record<Difficulty, readonly CatalogRecord[]>>): number {
  return DIFFICULTIES.reduce((total, difficulty) => total + records[difficulty].length, 0)
}

function incrementCount(histogram: Record<string, number>, value: number): void {
  const key = String(value)
  histogram[key] = (histogram[key] ?? 0) + 1
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

await new BalancedCatalogBuilder(new BalancedCatalogOptions(process.argv.slice(2))).run()
