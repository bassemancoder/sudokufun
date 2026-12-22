import { describe, expect, it, vi } from 'vitest'
import { CATALOG } from '../constants'
import type { CatalogRepository } from '../data/CatalogRepository'
import type { SettingsRepository } from '../data/SettingsRepository'
import type { PuzzleDefinition } from '../domain/PuzzleDefinition'
import type { PuzzleGenerationService } from './PuzzleGenerationService'
import { PuzzleResolver } from './PuzzleResolver'

const puzzle = {} as PuzzleDefinition

function createResolver(mediumCount: number, catalogPath: string | null = null): PuzzleResolver {
  const catalog = {
    getManifest: vi.fn().mockResolvedValue({
      catalogId: CATALOG.id,
      counts: { medium: mediumCount },
    }),
    getPuzzle: vi.fn().mockResolvedValue(puzzle),
  } as unknown as CatalogRepository
  const generation = {} as PuzzleGenerationService
  const settings = {
    getLastCatalogPath: () => catalogPath,
  } as SettingsRepository
  return new PuzzleResolver(catalog, generation, settings)
}

describe('PuzzleResolver next puzzle navigation', () => {
  it('resolves Medium 34 to Medium 35', async () => {
    const result = await createResolver(100).resolve('M-00034')

    expect(result.nextPuzzleCode).toBe('M-00035')
  })

  it('does not resolve a next puzzle at the end of a difficulty', async () => {
    const result = await createResolver(34).resolve('M-00034')

    expect(result.nextPuzzleCode).toBeNull()
  })

  it('returns official puzzles to the last catalog location', async () => {
    const result = await createResolver(100, '/catalog/medium/3').resolve('M-00034')

    expect(result.backPath).toBe('/catalog/medium/3')
  })

  it('returns direct puzzle links to their own difficulty when no catalog was visited', async () => {
    const result = await createResolver(100).resolve('M-00034')

    expect(result.backPath).toBe('/catalog/medium/1')
  })
})
