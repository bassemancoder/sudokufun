import { CATALOG, type Difficulty } from '../constants'
import { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { SudokuGrid } from '@sudokufun/core/model'
import {
  catalogManifestSchema,
  practiceIndexSchema,
  catalogShardSchema,
  type CatalogManifest,
  type PracticeIndex,
  type CatalogShard,
} from './catalogSchemas'

export class CatalogRepository {
  private readonly baseUrl: string
  private readonly fetcher: typeof fetch
  private manifest: CatalogManifest | null = null
  private practiceIndex: PracticeIndex | null = null
  private readonly shardCache = new Map<string, CatalogShard>()

  public constructor(baseUrl = import.meta.env.BASE_URL, fetcher: typeof fetch = fetch) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
    this.fetcher = fetcher
  }

  public async getManifest(): Promise<CatalogManifest> {
    if (this.manifest !== null) {
      return this.manifest
    }

    const response = await this.fetcher.call(
      globalThis,
      `${this.baseUrl}${CATALOG.manifestPath}`,
    )
    this.assertSuccessful(response)
    this.manifest = catalogManifestSchema.parse(await response.json())
    return this.manifest
  }

  public async getPuzzle(difficulty: Difficulty, puzzleIndex: number): Promise<PuzzleDefinition> {
    const manifest = await this.getManifest()
    this.assertPuzzleIndex(puzzleIndex, manifest.counts[difficulty])
    const page = Math.ceil(puzzleIndex / manifest.pageSize)
    const indexOnPage = (puzzleIndex - 1) % manifest.pageSize
    const shard = await this.getShard(difficulty, page)
    const record = shard.puzzles[indexOnPage]

    if (record === undefined) {
      throw new Error(`Puzzle ${difficulty} ${puzzleIndex} is missing from its catalog shard.`)
    }

    return new PuzzleDefinition(
      SudokuGrid.fromString(record.givens),
      SudokuGrid.fromString(record.solution),
      {
        difficulty,
        index: puzzleIndex,
        effortScore: record.effortScore,
        hardestTechniqueId: record.hardestTechniqueId,
        featuredTechniqueId: record.featuredTechniqueId,
        maximumChainDepth: record.maximumChainDepth,
        techniqueHistogram: record.techniqueHistogram,
        techniqueVersion: manifest.techniqueVersion,
      },
    )
  }

  public async getPracticeIndex(): Promise<PracticeIndex> {
    if (this.practiceIndex !== null) return this.practiceIndex
    const manifest = await this.getManifest()
    const response = await this.fetcher.call(
      globalThis,
      `${this.baseUrl}${CATALOG.practiceIndexPath}`,
    )
    this.assertSuccessful(response)
    const practiceIndex = practiceIndexSchema.parse(await response.json())
    if (
      practiceIndex.catalogId !== manifest.catalogId ||
      practiceIndex.techniqueVersion !== manifest.techniqueVersion
    ) throw new Error('Practice index does not match the active catalog.')
    this.practiceIndex = practiceIndex
    return practiceIndex
  }

  private async getShard(difficulty: Difficulty, page: number): Promise<CatalogShard> {
    const cacheKey = `${difficulty}:${page}`
    const cached = this.shardCache.get(cacheKey)
    if (cached !== undefined) {
      return cached
    }

    const path = `catalog/${difficulty}/page-${page}.json`
    const response = await this.fetcher.call(globalThis, `${this.baseUrl}${path}`)
    this.assertSuccessful(response)
    const shard = catalogShardSchema.parse(await response.json())

    if (shard.difficulty !== difficulty || shard.page !== page) {
      throw new Error(`Catalog shard ${path} has mismatched metadata.`)
    }

    this.shardCache.set(cacheKey, shard)
    return shard
  }

  private assertPuzzleIndex(puzzleIndex: number, puzzleCount: number): void {
    if (!Number.isInteger(puzzleIndex) || puzzleIndex < 1 || puzzleIndex > puzzleCount) {
      throw new Error(`Puzzle index must be between 1 and ${puzzleCount}.`)
    }
  }

  private assertSuccessful(response: Response): void {
    if (!response.ok) {
      throw new Error(`Catalog request failed with status ${response.status}.`)
    }
  }
}