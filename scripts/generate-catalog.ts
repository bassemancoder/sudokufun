import { access, cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { dirname, join } from 'node:path'
import { Worker } from 'node:worker_threads'
import {
  CATALOG,
  DIFFICULTIES,
  DIFFICULTY_RANK,
  GENERATION,
  TECHNIQUE_CATALOG_VERSION,
  type Difficulty,
} from '../src/constants.js'
import type { TechniqueId } from '@sudokufun/core/logic'
import type { GeneratedPuzzleData } from './catalog-generation-worker.js'

type TechniqueHistogram = Partial<Record<TechniqueId, number>>

interface CatalogRecord {
  readonly givens: string
  readonly solution: string
  readonly effortScore: number
  readonly hardestTechniqueId: TechniqueId
  readonly maximumChainDepth: number
  readonly techniqueHistogram: Readonly<TechniqueHistogram>
  readonly seed: string
}

interface PublishedCatalogManifest {
  readonly catalogId: string
  readonly pageSize: number
  readonly techniqueVersion: number
  readonly counts: Record<Difficulty, number>
  readonly hardestTechniqueHistograms: Record<Difficulty, TechniqueHistogram>
  readonly stepTechniqueHistograms: Record<Difficulty, TechniqueHistogram>
}

class CatalogGenerationOptions {
  private readonly counts: Readonly<Record<Difficulty, number>>
  public readonly catalogId: string
  public readonly outputPath: string
  public readonly workerCount: number
  public readonly resume: boolean

  public constructor(argumentsList: readonly string[]) {
    const explicitCount = this.readOptional(argumentsList, '--count')
    const uniformCount = explicitCount === null ? null : Number.parseInt(explicitCount, 10)
    this.counts = Object.fromEntries(DIFFICULTIES.map((difficulty) => [
      difficulty,
      this.readInteger(
        argumentsList,
        `--${difficulty}-count`,
        uniformCount ?? GENERATION.targetCounts[difficulty],
      ),
    ])) as Record<Difficulty, number>
    this.catalogId = CATALOG.id
    this.outputPath = this.readText(argumentsList, '--output', join('public', 'catalog'))
    this.workerCount = this.readInteger(
      argumentsList,
      '--workers',
      Math.min(GENERATION.maximumGenerationWorkers, availableParallelism()),
    )
    this.resume = argumentsList.includes('--resume')
    for (const difficulty of DIFFICULTIES) {
      const count = this.counts[difficulty]
      if (count < 1 || count > CATALOG.maximumPuzzlesPerDifficulty) {
        throw new Error(
          `${difficulty} count must be between 1 and ${CATALOG.maximumPuzzlesPerDifficulty}.`,
        )
      }
    }
    if (this.workerCount < 1 || this.workerCount > GENERATION.maximumGenerationWorkers) {
      throw new Error(`Workers must be between 1 and ${GENERATION.maximumGenerationWorkers}.`)
    }
  }

  public getTargetCount(difficulty: Difficulty): number {
    return this.counts[difficulty]
  }

  private readInteger(argumentsList: readonly string[], name: string, fallback: number): number {
    const value = this.readOptional(argumentsList, name)
    return value === null ? fallback : Number.parseInt(value, 10)
  }

  private readText(argumentsList: readonly string[], name: string, fallback: string): string {
    return this.readOptional(argumentsList, name) ?? fallback
  }

  private readOptional(argumentsList: readonly string[], name: string): string | null {
    const index = argumentsList.indexOf(name)
    return index < 0 ? null : argumentsList[index + 1] ?? null
  }
}

interface GenerationBatchResponse {
  readonly puzzles: readonly GeneratedPuzzleData[]
  readonly error?: string
}

class SeedSearchPool {
  private readonly workers: readonly Worker[]

  public constructor(workerCount: number) {
    this.workers = Array.from(
      { length: workerCount },
      () => new Worker(new URL('./catalog-generation-worker.ts', import.meta.url)),
    )
  }

  public async findNext(
    difficulty: Difficulty,
    startingSeed: bigint,
  ): Promise<GeneratedPuzzleData> {
    let attempted = 0
    let nextSeed = startingSeed
    while (attempted < GENERATION.maximumAttemptsPerPuzzle) {
      let scheduled = 0
      const requests = this.workers.flatMap((worker) => {
        const remaining = GENERATION.maximumAttemptsPerPuzzle - attempted - scheduled
        if (remaining <= 0) return []
        const count = Math.min(GENERATION.generationWorkerBatchSize, remaining)
        const batchSeed = nextSeed + BigInt(scheduled)
        scheduled += count
        return [this.runBatch(worker, difficulty, batchSeed, count)]
      })
      const responses = await Promise.all(requests)
      const accepted = responses
        .flatMap((response) => response.puzzles)
        .sort((firstPuzzle, secondPuzzle) =>
          BigInt(firstPuzzle.seed) < BigInt(secondPuzzle.seed) ? -1 : 1,
        )
      if (accepted.length > 0) return accepted[0]
      attempted += scheduled
      nextSeed += BigInt(scheduled)
    }
    throw new Error(`Unable to generate a ${difficulty} puzzle within the attempt limit.`)
  }

  public async close(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.terminate()))
  }

  private runBatch(
    worker: Worker,
    difficulty: Difficulty,
    startingSeed: bigint,
    count: number,
  ): Promise<GenerationBatchResponse> {
    return new Promise((resolve, reject) => {
      const onError = (error: Error): void => {
        worker.removeListener('message', onMessage)
        reject(error)
      }
      const onMessage = (response: GenerationBatchResponse): void => {
        worker.removeListener('error', onError)
        if (response.error !== undefined) reject(new Error(response.error))
        else resolve(response)
      }
      worker.once('error', onError)
      worker.once('message', onMessage)
      worker.postMessage({ difficulty, startingSeed: startingSeed.toString(), count })
    })
  }
}

class CatalogGeneratorCli {
  private readonly seenGivens = new Set<string>()
  private publicationQueue = Promise.resolve()

  public async run(options: CatalogGenerationOptions): Promise<void> {
    const stagingPath = `${options.outputPath}.staging`
    await this.prepareStaging(options, stagingPath)
    const counts = Object.fromEntries(
      DIFFICULTIES.map((difficulty) => [difficulty, options.getTargetCount(difficulty)]),
    ) as Record<Difficulty, number>
    const recordsByDifficulty = {} as Record<Difficulty, readonly CatalogRecord[]>

    const jobs = await Promise.all(DIFFICULTIES.map(async (difficulty) => {
      const targetCount = counts[difficulty]
      const existingRecords = options.resume
        ? await this.loadExistingRecords(stagingPath, difficulty, targetCount)
        : []
      existingRecords.forEach((record) => this.seenGivens.add(record.givens))
      if (existingRecords.length > 0) {
        console.log(`Resuming ${difficulty} from ${existingRecords.length}/${targetCount}.`)
      }
      return { difficulty, targetCount, existingRecords }
    }))
    const completedJobs = jobs.filter((job) => job.existingRecords.length >= job.targetCount)
    const pendingJobs = jobs.filter((job) => job.existingRecords.length < job.targetCount)
    console.log(
      `Generating ${pendingJobs.length} incomplete difficulties with ${options.workerCount} total workers.`,
    )

    for (const job of completedJobs) {
      recordsByDifficulty[job.difficulty] = job.existingRecords
      await this.queuePublication(
        stagingPath,
        options,
        job.difficulty,
        job.existingRecords,
      )
    }
    for (let offset = 0; offset < pendingJobs.length; offset += options.workerCount) {
      const group = pendingJobs.slice(offset, offset + options.workerCount)
      await Promise.all(group.map((job, index) => this.processDifficulty(
        job.difficulty,
        job.targetCount,
        this.getWorkerAllocation(options.workerCount, group.length, index),
        job.existingRecords,
        stagingPath,
        options,
        recordsByDifficulty,
      )))
    }

    await this.writeJson(join(stagingPath, 'manifest.json'), {
      catalogId: options.catalogId,
      pageSize: CATALOG.puzzlesPerShard,
      techniqueVersion: TECHNIQUE_CATALOG_VERSION,
      counts,
      hardestTechniqueHistograms: Object.fromEntries(DIFFICULTIES.map((difficulty) => [
        difficulty,
        this.createHardestTechniqueHistogram(recordsByDifficulty[difficulty]),
      ])),
      stepTechniqueHistograms: Object.fromEntries(DIFFICULTIES.map((difficulty) => [
        difficulty,
        this.createStepTechniqueHistogram(recordsByDifficulty[difficulty]),
      ])),
    })
    await rm(options.outputPath, { recursive: true, force: true })
    await mkdir(dirname(options.outputPath), { recursive: true })
    await cp(stagingPath, options.outputPath, { recursive: true })
    await rm(stagingPath, { recursive: true, force: true })
    const totalCount = DIFFICULTIES.reduce(
      (total, difficulty) => total + counts[difficulty],
      0,
    )
    console.log(`Generated ${totalCount} puzzles in ${options.outputPath}.`)
  }

  private async processDifficulty(
    difficulty: Difficulty,
    targetCount: number,
    workerCount: number,
    existingRecords: readonly CatalogRecord[],
    stagingPath: string,
    options: CatalogGenerationOptions,
    recordsByDifficulty: Record<Difficulty, readonly CatalogRecord[]>,
  ): Promise<void> {
    const seedSearch = new SeedSearchPool(workerCount)
    console.log(`Generating ${difficulty} with ${workerCount} worker${workerCount === 1 ? '' : 's'}.`)
    try {
      const records = await this.generateDifficulty(
        difficulty,
        targetCount,
        seedSearch,
        existingRecords,
        join(stagingPath, '.checkpoints', `${difficulty}.json`),
      )
      recordsByDifficulty[difficulty] = records
      await this.queuePublication(stagingPath, options, difficulty, records)
    } finally {
      await seedSearch.close()
    }
  }

  private getWorkerAllocation(total: number, jobs: number, index: number): number {
    const workersPerJob = Math.floor(total / jobs)
    return workersPerJob + (index < total % jobs ? 1 : 0)
  }

  private queuePublication(
    stagingPath: string,
    options: CatalogGenerationOptions,
    difficulty: Difficulty,
    records: readonly CatalogRecord[],
  ): Promise<void> {
    this.publicationQueue = this.publicationQueue.then(async () => {
      await this.writeShards(stagingPath, difficulty, records)
      await this.publishDifficulty(
        stagingPath,
        options.outputPath,
        options.catalogId,
        difficulty,
        records,
      )
      await rm(join(stagingPath, '.checkpoints', `${difficulty}.json`), { force: true })
    })
    return this.publicationQueue
  }

  private async generateDifficulty(
    difficulty: Difficulty,
    count: number,
    seedSearch: SeedSearchPool,
    existingRecords: readonly CatalogRecord[],
    checkpointPath: string,
  ): Promise<CatalogRecord[]> {
    const records: CatalogRecord[] = [...existingRecords]
    const hardestHistogram: TechniqueHistogram = {}
    records.forEach((record) => {
      hardestHistogram[record.hardestTechniqueId] =
        (hardestHistogram[record.hardestTechniqueId] ?? 0) + 1
    })
    let seed = records.length === 0
      ? this.getStartingSeed(difficulty)
      : BigInt(records.at(-1)!.seed) + GENERATION.seedIncrement
    while (records.length < count) {
      const generated = await seedSearch.findNext(difficulty, seed)
      seed = BigInt(generated.seed) + GENERATION.seedIncrement
      if (this.seenGivens.has(generated.givens)) continue
      this.seenGivens.add(generated.givens)
      records.push(this.toRecord(generated))
      hardestHistogram[generated.hardestTechniqueId] =
        (hardestHistogram[generated.hardestTechniqueId] ?? 0) + 1
      await this.writeJson(checkpointPath, { records })
      console.log(`${difficulty} ${records.length}/${count} seed=${generated.seed}`)
    }
    return records
  }

  private async loadExistingRecords(
    root: string,
    difficulty: Difficulty,
    count: number,
  ): Promise<CatalogRecord[]> {
    const checkpoint = await this.readRecords(
      join(root, '.checkpoints', `${difficulty}.json`),
      'records',
    )
    if (checkpoint.length > 0) return checkpoint.slice(0, count)

    const records: CatalogRecord[] = []
    const pageCount = Math.ceil(count / CATALOG.puzzlesPerShard)
    for (let page = 1; page <= pageCount; page += 1) {
      records.push(...await this.readRecords(
        join(root, difficulty, `page-${page}.json`),
        'puzzles',
      ))
    }
    return records.slice(0, count)
  }

  private async publishDifficulty(
    stagingPath: string,
    outputPath: string,
    catalogId: string,
    difficulty: Difficulty,
    records: readonly CatalogRecord[],
  ): Promise<void> {
    await mkdir(outputPath, { recursive: true })
    const targetPath = join(outputPath, difficulty)
    const publishingPath = join(outputPath, `.${difficulty}.publishing`)
    await rm(publishingPath, { recursive: true, force: true })
    await cp(join(stagingPath, difficulty), publishingPath, { recursive: true })
    await rm(targetPath, { recursive: true, force: true })
    await rename(publishingPath, targetPath)

    const manifest = await this.loadPublishedManifest(outputPath, catalogId)
    manifest.counts[difficulty] = records.length
    manifest.hardestTechniqueHistograms[difficulty] =
      this.createHardestTechniqueHistogram(records)
    manifest.stepTechniqueHistograms[difficulty] = this.createStepTechniqueHistogram(records)
    await this.writeJsonAtomic(join(outputPath, 'manifest.json'), manifest)
    console.log(`Published ${difficulty} ${records.length} to ${outputPath}.`)
  }

  private async loadPublishedManifest(
    outputPath: string,
    catalogId: string,
  ): Promise<PublishedCatalogManifest> {
    const manifestPath = join(outputPath, 'manifest.json')
    if (await this.pathExists(manifestPath)) {
      const manifest = JSON.parse(
        await readFile(manifestPath, 'utf8'),
      ) as PublishedCatalogManifest
      if (manifest.catalogId !== catalogId) {
        throw new Error(`Cannot publish ${catalogId} over catalog ${manifest.catalogId}.`)
      }
      return manifest
    }

    const emptyHistograms = (): Record<Difficulty, TechniqueHistogram> =>
      Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, {}])) as
        Record<Difficulty, TechniqueHistogram>
    return {
      catalogId,
      pageSize: CATALOG.puzzlesPerShard,
      techniqueVersion: TECHNIQUE_CATALOG_VERSION,
      counts: Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, 0])) as
        Record<Difficulty, number>,
      hardestTechniqueHistograms: emptyHistograms(),
      stepTechniqueHistograms: emptyHistograms(),
    }
  }

  private async prepareStaging(
    options: CatalogGenerationOptions,
    stagingPath: string,
  ): Promise<void> {
    if (!options.resume) {
      await rm(stagingPath, { recursive: true, force: true })
    } else if (!await this.pathExists(stagingPath) && await this.pathExists(options.outputPath)) {
      await this.assertResumeCompatible(options.outputPath, options.catalogId)
      await cp(options.outputPath, stagingPath, { recursive: true })
    }
    await mkdir(stagingPath, { recursive: true })
  }

  private async assertResumeCompatible(outputPath: string, catalogId: string): Promise<void> {
    const manifest = JSON.parse(
      await readFile(join(outputPath, 'manifest.json'), 'utf8'),
    ) as { catalogId?: string; techniqueVersion?: number }
    if (manifest.catalogId !== catalogId) {
      throw new Error(
        `Cannot resume catalog ${catalogId} from ${manifest.catalogId ?? 'an unknown catalog'}.`,
      )
    }
    if (manifest.techniqueVersion !== TECHNIQUE_CATALOG_VERSION) {
      throw new Error('Cannot resume a catalog created with a different technique version.')
    }
  }

  private async pathExists(path: string): Promise<boolean> {
    try {
      await access(path)
      return true
    } catch {
      return false
    }
  }

  private async readRecords(
    path: string,
    property: 'puzzles' | 'records',
  ): Promise<CatalogRecord[]> {
    try {
      const parsed = JSON.parse(await readFile(path, 'utf8')) as
        Partial<Record<'puzzles' | 'records', CatalogRecord[]>>
      return parsed[property] ?? []
    } catch {
      return []
    }
  }

  private createHardestTechniqueHistogram(records: readonly CatalogRecord[]): TechniqueHistogram {
    const histogram: TechniqueHistogram = {}
    for (const record of records) {
      histogram[record.hardestTechniqueId] = (histogram[record.hardestTechniqueId] ?? 0) + 1
    }
    return histogram
  }

  private createStepTechniqueHistogram(records: readonly CatalogRecord[]): TechniqueHistogram {
    const histogram: TechniqueHistogram = {}
    for (const record of records) {
      for (const [techniqueId, count] of Object.entries(record.techniqueHistogram)) {
        const id = techniqueId as TechniqueId
        histogram[id] = (histogram[id] ?? 0) + count
      }
    }
    return histogram
  }

  private getStartingSeed(difficulty: Difficulty): bigint {
    const tierOffset = BigInt(DIFFICULTY_RANK[difficulty]) * GENERATION.tierSeedStride
    return BigInt(GENERATION.catalogSeed) + tierOffset
  }

  private toRecord(puzzle: GeneratedPuzzleData): CatalogRecord {
    return {
      givens: puzzle.givens,
      solution: puzzle.solution,
      effortScore: puzzle.effortScore,
      hardestTechniqueId: puzzle.hardestTechniqueId,
      maximumChainDepth: puzzle.maximumChainDepth,
      techniqueHistogram: puzzle.techniqueHistogram,
      seed: puzzle.seed,
    }
  }

  private async writeShards(
    root: string,
    difficulty: Difficulty,
    records: readonly CatalogRecord[],
  ): Promise<void> {
    const pageCount = Math.ceil(records.length / CATALOG.puzzlesPerShard)
    for (let page = 1; page <= pageCount; page += 1) {
      const startIndex = (page - 1) * CATALOG.puzzlesPerShard
      await this.writeJson(join(root, difficulty, `page-${page}.json`), {
        difficulty,
        page,
        puzzles: records.slice(startIndex, startIndex + CATALOG.puzzlesPerShard),
      })
    }
  }

  private async writeJson(path: string, value: unknown): Promise<void> {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  }

  private async writeJsonAtomic(path: string, value: unknown): Promise<void> {
    const temporaryPath = `${path}.tmp`
    await this.writeJson(temporaryPath, value)
    await rm(path, { force: true })
    await rename(temporaryPath, path)
  }
}

await new CatalogGeneratorCli().run(new CatalogGenerationOptions(process.argv.slice(2)))