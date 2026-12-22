import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { CATALOG } from '../constants'
import { ProgressDatabase } from './ProgressDatabase'
import { ProgressRepository } from './ProgressRepository'

const databaseName = `sudoku-test-${crypto.randomUUID()}`
const database = new ProgressDatabase(databaseName)
const repository = new ProgressRepository(database)

afterEach(async () => {
  await database.attempts.clear()
  await database.statistics.clear()
})

describe('ProgressRepository', () => {
  it('persists an unfinished attempt', async () => {
    await repository.saveAttempt({
      id: `${CATALOG.id}:E-00001`,
      catalogId: CATALOG.id,
      puzzleCode: 'E-00001',
      values: Array<number>(81).fill(0),
      notes: Array.from({ length: 81 }, () => []),
      mistakes: 0,
      hintsUsed: 0,
      undoStack: [],
      redoStack: [],
      activeTimeMs: 500,
      startedAt: 100,
      lastPlayedAt: 600,
    })

    expect((await repository.getAttempt(`${CATALOG.id}:E-00001`))?.activeTimeMs).toBe(500)
  })

  it('updates best and latest completion statistics', async () => {
    const id = `${CATALOG.id}:E-00001`
    await repository.recordCompletion(id, CATALOG.id, 'E-00001', {
      activeTimeMs: 2_000,
      mistakes: 2,
      hintsUsed: 1,
      completedAt: 10,
    })
    const result = await repository.recordCompletion(id, CATALOG.id, 'E-00001', {
      activeTimeMs: 3_000,
      mistakes: 0,
      hintsUsed: 2,
      completedAt: 20,
    })

    expect(result.completionCount).toBe(2)
    expect(result.bestActiveTimeMs).toBe(2_000)
    expect(result.lowestMistakes).toBe(0)
    expect(result.latestResult.activeTimeMs).toBe(3_000)
  })
})

describe('ProgressDatabase version 2 migration', () => {
  it('deletes legacy catalog progress during the version 2 upgrade', async () => {
    const migrationDatabaseName = `sudoku-migration-${crypto.randomUUID()}`
    const legacyDatabase = new Dexie(migrationDatabaseName)
    legacyDatabase.version(1).stores({
      attempts: '&id, catalogId, puzzleCode, lastPlayedAt',
      statistics: '&id, catalogId, puzzleCode, lastPlayedAt',
    })
    await legacyDatabase.table('attempts').put({
      id: 'legacy:E-00001',
      catalogId: 'legacy',
      puzzleCode: 'E-00001',
      lastPlayedAt: 1,
    })
    await legacyDatabase.table('statistics').put({
      id: 'legacy:E-00001',
      catalogId: 'legacy',
      puzzleCode: 'E-00001',
      lastPlayedAt: 1,
    })
    legacyDatabase.close()

    const migratedDatabase = new ProgressDatabase(migrationDatabaseName)
    await migratedDatabase.open()

    expect(await migratedDatabase.attempts.count()).toBe(0)
    expect(await migratedDatabase.statistics.count()).toBe(0)
    migratedDatabase.close()
    await Dexie.delete(migrationDatabaseName)
  })
})

describe('ProgressDatabase retired catalog reset', () => {
  it('deletes retired official progress and preserves generated progress', async () => {
    const migrationDatabaseName = `sudoku-single-catalog-${crypto.randomUUID()}`
    const legacyDatabase = new Dexie(migrationDatabaseName)
    const stores = {
      attempts: '&id, catalogId, puzzleCode, lastPlayedAt',
      statistics: '&id, catalogId, puzzleCode, lastPlayedAt',
    }
    legacyDatabase.version(1).stores(stores)
    legacyDatabase.version(2).stores(stores)
    await legacyDatabase.open()
    await legacyDatabase.table('attempts').put({
      id: 'development-v6:E-00001',
      catalogId: 'development-v6',
      puzzleCode: 'E-00001',
      values: Array<number>(81).fill(0),
      notes: Array.from({ length: 81 }, () => []),
      mistakes: 1,
      hintsUsed: 2,
      undoStack: [],
      redoStack: [],
      activeTimeMs: 500,
      startedAt: 100,
      lastPlayedAt: 600,
    })
    await legacyDatabase.table('statistics').put({
      id: 'development-v6:E-00002',
      catalogId: 'development-v6',
      puzzleCode: 'E-00002',
      completionCount: 1,
      bestActiveTimeMs: 2_000,
      lowestMistakes: 0,
      lowestHintsUsed: 1,
      latestResult: { activeTimeMs: 2_000, mistakes: 0, hintsUsed: 1, completedAt: 300 },
      lastPlayedAt: 300,
    })
    await legacyDatabase.table('attempts').put({
      id: 'generated-v1:G1-M-42',
      catalogId: 'generated-v1',
      puzzleCode: 'G1-M-42',
      lastPlayedAt: 700,
    })
    await legacyDatabase.table('statistics').put({
      id: 'generated-v1:G1-H-43',
      catalogId: 'generated-v1',
      puzzleCode: 'G1-H-43',
      lastPlayedAt: 800,
    })
    legacyDatabase.close()

    const migratedDatabase = new ProgressDatabase(migrationDatabaseName)
    await migratedDatabase.open()

    expect(await migratedDatabase.attempts.get('development-v6:E-00001')).toBeUndefined()
    expect(await migratedDatabase.statistics.get('development-v6:E-00002')).toBeUndefined()
    expect(await migratedDatabase.attempts.get('generated-v1:G1-M-42')).toMatchObject({
      catalogId: 'generated-v1',
      puzzleCode: 'G1-M-42',
    })
    expect(await migratedDatabase.statistics.get('generated-v1:G1-H-43')).toMatchObject({
      catalogId: 'generated-v1',
      puzzleCode: 'G1-H-43',
    })
    migratedDatabase.close()
    await Dexie.delete(migrationDatabaseName)
  })
})

describe('ProgressRepository retired catalog recovery', () => {
  it('deletes retired progress left in an existing database', async () => {
    const migrationDatabaseName = `sudoku-recovery-${crypto.randomUUID()}`
    const legacyDatabase = new Dexie(migrationDatabaseName)
    const stores = {
      attempts: '&id, catalogId, puzzleCode, lastPlayedAt',
      statistics: '&id, catalogId, puzzleCode, lastPlayedAt',
    }
    legacyDatabase.version(1).stores(stores)
    legacyDatabase.version(2).stores(stores)
    legacyDatabase.version(3).stores(stores)
    await legacyDatabase.open()
    await legacyDatabase.table('attempts').put({
      id: 'development-v6:M-00001',
      catalogId: 'development-v6',
      puzzleCode: 'M-00001',
      values: Array<number>(81).fill(0),
      notes: Array.from({ length: 81 }, () => []),
      mistakes: 0,
      hintsUsed: 0,
      undoStack: [],
      redoStack: [],
      activeTimeMs: 900,
      startedAt: 100,
      lastPlayedAt: 1_000,
    })
    legacyDatabase.close()

    const recoveryDatabase = new ProgressDatabase(migrationDatabaseName)
    const recoveryRepository = new ProgressRepository(recoveryDatabase)
    const attempts = await recoveryRepository.getAttemptsForCatalog(CATALOG.id)

    expect(attempts).toHaveLength(0)
    expect(await recoveryDatabase.attempts.get('development-v6:M-00001')).toBeUndefined()
    await recoveryRepository.close()
    await Dexie.delete(migrationDatabaseName)
  })
})