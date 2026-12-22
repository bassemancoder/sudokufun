import Dexie, { type Table } from 'dexie'
import { GENERATED } from '../constants'
import type { GeneratedPuzzleRecord } from './generatedPuzzleModels'

export class GeneratedPuzzleDatabase extends Dexie {
  public puzzles!: Table<GeneratedPuzzleRecord, string>

  public constructor(databaseName: string = GENERATED.databaseName) {
    super(databaseName)
    this.version(GENERATED.schemaVersion).stores({
      [GENERATED.puzzlesStore]: '&code, difficulty, createdAt',
    })
  }
}