import Dexie, { type Table } from 'dexie'
import { CATALOG, STORAGE } from '../constants'
import type { PuzzleStatistics, SavedAttempt } from './progressModels'

export class ProgressDatabase extends Dexie {
  public attempts!: Table<SavedAttempt, string>
  public statistics!: Table<PuzzleStatistics, string>

  public constructor(databaseName: string = STORAGE.databaseName) {
    super(databaseName)
    const stores = {
      [STORAGE.attemptsStore]: '&id, catalogId, puzzleCode, lastPlayedAt',
      [STORAGE.statisticsStore]: '&id, catalogId, puzzleCode, lastPlayedAt',
    }
    this.version(1).stores(stores)
    this.version(2).stores(stores).upgrade(async (transaction) => {
      await transaction.table(STORAGE.attemptsStore).clear()
      await transaction.table(STORAGE.statisticsStore).clear()
    })
    this.version(STORAGE.schemaVersion).stores(stores).upgrade(async (transaction) => {
      await this.removeRetiredRecords(transaction.table(STORAGE.attemptsStore))
      await this.removeRetiredRecords(transaction.table(STORAGE.statisticsStore))
    })
  }

  public async prepareCatalogRecords(): Promise<void> {
    await this.transaction('rw', this.attempts, this.statistics, async () => {
      await this.removeRetiredRecords(this.attempts)
      await this.removeRetiredRecords(this.statistics)
    })
  }

  private async removeRetiredRecords<T extends {
    catalogId: string
  }>(
    table: Table<T, string>,
  ): Promise<void> {
    for (const catalogId of CATALOG.retiredIds) {
      await table.where('catalogId').equals(catalogId).delete()
    }
  }
}