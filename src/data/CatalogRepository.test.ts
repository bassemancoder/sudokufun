import { describe, expect, it, vi } from 'vitest'
import { CATALOG } from '../constants'
import { CatalogRepository } from './CatalogRepository'

const puzzle = {
  givens: '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
  solution: '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  effortScore: 12,
  hardestTechniqueId: 'hidden-single',
  maximumChainDepth: 0,
  techniqueHistogram: { 'naked-single': 10, 'hidden-single': 1 },
  seed: '42',
}

const manifest = {
  catalogId: CATALOG.id,
  pageSize: 1000,
  techniqueVersion: 1,
  counts: {
    entry: 1,
    easy: 1,
    medium: 1,
    hard: 1,
    expert: 1,
    master: 1,
    impossible: 1,
  },
  hardestTechniqueHistograms: {
    entry: {}, easy: { 'hidden-single': 1 }, medium: {}, hard: {},
    expert: {}, master: {}, impossible: {},
  },
  stepTechniqueHistograms: {
    entry: {}, easy: puzzle.techniqueHistogram, medium: {}, hard: {},
    expert: {}, master: {}, impossible: {},
  },
}

describe('CatalogRepository', () => {
  it('loads and validates a puzzle from the correct shard', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify(manifest)))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        difficulty: 'easy',
        page: 1,
        puzzles: [puzzle],
      })))

    const result = await new CatalogRepository('/app/', fetcher).getPuzzle('easy', 1)

    expect(result.code).toBe('E-00001')
    expect(result.solution.toString()).toBe(puzzle.solution)
    expect(fetcher).toHaveBeenLastCalledWith('/app/catalog/easy/page-1.json')
  })

  it('normalizes a cached legacy manifest to the single catalog identity', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({
      ...manifest,
      catalogId: 'development-v6',
      development: true,
      minimumHardestTechniqueQuota: 0,
    })))

    const result = await new CatalogRepository('/app/', fetcher).getManifest()

    expect(result.catalogId).toBe(CATALOG.id)
  })

  it('rejects an unknown catalog identity', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({
      ...manifest,
      catalogId: 'unknown-catalog',
    })))

    await expect(new CatalogRepository('/app/', fetcher).getManifest()).rejects.toThrow()
  })

  it('loads and caches the practice index for the active catalog', async () => {
    const practiceIndex = {
      catalogId: CATALOG.id,
      techniqueVersion: manifest.techniqueVersion,
      puzzlesByTechnique: { 'xy-wing': ['M-00001'] },
    }
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify(manifest)))
      .mockResolvedValueOnce(new Response(JSON.stringify(practiceIndex)))
    const repository = new CatalogRepository('/app/', fetcher)

    expect(await repository.getPracticeIndex()).toEqual(practiceIndex)
    expect(await repository.getPracticeIndex()).toEqual(practiceIndex)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenLastCalledWith('/app/catalog/practice-index.json')
  })

  it('rejects a practice index from another technique version', async () => {
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify(manifest)))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        catalogId: CATALOG.id,
        techniqueVersion: manifest.techniqueVersion + 1,
        puzzlesByTechnique: {},
      })))

    await expect(new CatalogRepository('/app/', fetcher).getPracticeIndex()).rejects.toThrow(
      'does not match the active catalog',
    )
  })
})