import { GENERATED } from '../constants'
import type { CatalogRepository } from '../data/CatalogRepository'
import type { SettingsRepository } from '../data/SettingsRepository'
import type { PuzzleDefinition } from '../domain/PuzzleDefinition'
import type { PuzzleGenerationService } from './PuzzleGenerationService'
import { PuzzleCode } from './PuzzleCode'
import { parsePuzzleReference } from './PuzzleReference'

export interface ResolvedPuzzle {
  readonly puzzle: PuzzleDefinition
  readonly catalogId: string
  readonly backPath: string
  readonly generated: boolean
  readonly nextPuzzleCode: string | null
}

export class PuzzleResolver {
  private readonly catalog: CatalogRepository
  private readonly generation: PuzzleGenerationService
  private readonly settings: SettingsRepository

  public constructor(
    catalog: CatalogRepository,
    generation: PuzzleGenerationService,
    settings: SettingsRepository,
  ) {
    this.catalog = catalog
    this.generation = generation
    this.settings = settings
  }

  public async resolve(value: string, signal?: AbortSignal): Promise<ResolvedPuzzle> {
    const reference = parsePuzzleReference(value)
    if (reference.kind === 'generated') {
      return {
        puzzle: await this.generation.reconstruct(reference.code, signal),
        catalogId: GENERATED.catalogId,
        backPath: '/generated',
        generated: true,
        nextPuzzleCode: null,
      }
    }

    const manifest = await this.catalog.getManifest()
    const nextPuzzleCode = reference.code.index < manifest.counts[reference.code.difficulty]
      ? new PuzzleCode(reference.code.difficulty, reference.code.index + 1).toString()
      : null
    return {
      puzzle: await this.catalog.getPuzzle(reference.code.difficulty, reference.code.index),
      catalogId: manifest.catalogId,
      backPath: this.settings.getLastCatalogPath() ??
        `/catalog/${reference.code.difficulty}/1`,
      generated: false,
      nextPuzzleCode,
    }
  }
}