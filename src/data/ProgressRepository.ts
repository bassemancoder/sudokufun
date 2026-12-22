import type { CompletionResult, PuzzleStatistics, SavedAttempt } from './progressModels'
import { ProgressDatabase } from './ProgressDatabase'

export class ProgressRepository {
  private readonly database: ProgressDatabase
  private readonly catalogMigration: Promise<void>

  public constructor(database = new ProgressDatabase()) {
    this.database = database
    this.catalogMigration = database.prepareCatalogRecords()
  }

  public async getAttempt(id: string): Promise<SavedAttempt | undefined> {
    await this.catalogMigration
    return this.database.attempts.get(id)
  }

  public async getAttemptsForCatalog(catalogId: string): Promise<readonly SavedAttempt[]> {
    await this.catalogMigration
    return this.database.attempts.where('catalogId').equals(catalogId).toArray()
  }

  public async saveAttempt(attempt: SavedAttempt): Promise<void> {
    await this.catalogMigration
    await this.database.attempts.put(attempt)
  }

  public async deleteAttempt(id: string): Promise<void> {
    await this.catalogMigration
    await this.database.attempts.delete(id)
  }

  public async getStatistics(id: string): Promise<PuzzleStatistics | undefined> {
    await this.catalogMigration
    return this.database.statistics.get(id)
  }

  public async getStatisticsForCatalog(catalogId: string): Promise<readonly PuzzleStatistics[]> {
    await this.catalogMigration
    return this.database.statistics.where('catalogId').equals(catalogId).toArray()
  }

  public async recordCompletion(
    id: string,
    catalogId: string,
    puzzleCode: string,
    result: CompletionResult,
  ): Promise<PuzzleStatistics> {
    await this.catalogMigration
    const previous = await this.database.statistics.get(id)
    const statistics: PuzzleStatistics = {
      id,
      catalogId,
      puzzleCode,
      completionCount: (previous?.completionCount ?? 0) + 1,
      bestActiveTimeMs: Math.min(previous?.bestActiveTimeMs ?? Infinity, result.activeTimeMs),
      lowestMistakes: Math.min(previous?.lowestMistakes ?? Infinity, result.mistakes),
      lowestHintsUsed: Math.min(previous?.lowestHintsUsed ?? Infinity, result.hintsUsed),
      latestResult: result,
      lastPlayedAt: result.completedAt,
    }

    await this.database.transaction('rw', this.database.attempts, this.database.statistics, async () => {
      await this.database.statistics.put(statistics)
      await this.database.attempts.delete(id)
    })
    return statistics
  }

  public async close(): Promise<void> {
    this.database.close()
  }
}