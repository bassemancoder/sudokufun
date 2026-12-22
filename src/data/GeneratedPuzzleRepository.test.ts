import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { GeneratedPuzzleCode } from '../application/GeneratedPuzzleCode'
import type { GeneratedPuzzle } from '@sudokufun/core/generator'
import { SudokuGrid } from '@sudokufun/core/model'
import { GeneratedPuzzleDatabase } from './GeneratedPuzzleDatabase'
import { GeneratedPuzzleRepository } from './GeneratedPuzzleRepository'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const database = new GeneratedPuzzleDatabase(`generated-test-${crypto.randomUUID()}`)
const repository = new GeneratedPuzzleRepository(database)

afterEach(async () => {
  await database.puzzles.clear()
})

describe('GeneratedPuzzleRepository', () => {
  it('persists and restores a generated puzzle snapshot', async () => {
    const puzzle = createPuzzle(42n)

    const saved = await repository.save(puzzle, 100)
    const restored = await repository.getPuzzle(saved.code)

    expect(saved.code).toBe(new GeneratedPuzzleCode('easy', 42n).toString())
    expect(restored?.givens.toString()).toBe(PUZZLE)
    expect(restored?.solution.toString()).toBe(SOLUTION)
    expect(restored?.metadata.index).toBeUndefined()
  })

  it('returns generated records newest first', async () => {
    await repository.save(createPuzzle(1n), 100)
    await repository.save(createPuzzle(2n), 200)

    expect((await repository.getAll()).map((record) => record.seed)).toEqual(['2', '1'])
  })

  it('rejects a record whose code and seed disagree', async () => {
    const puzzle = createPuzzle(42n)
    const saved = await repository.save(puzzle, 100)
    const record = await repository.getRecord(saved.code)

    await expect(repository.saveRecord({ ...record!, seed: '43' })).rejects.toThrow(
      'does not match its code',
    )
  })
})

function createPuzzle(seed: bigint): GeneratedPuzzle {
  return {
    givens: SudokuGrid.fromString(PUZZLE),
    solution: SudokuGrid.fromString(SOLUTION),
    difficulty: 'easy',
    effortScore: 12,
    hardestTechniqueId: 'hidden-single',
    maximumChainDepth: 0,
    techniqueHistogram: { 'hidden-single': 1 },
    seed,
  }
}