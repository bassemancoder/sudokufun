import { GENERATED, TECHNIQUE_CATALOG_VERSION } from '../constants'
import { GeneratedPuzzleCode } from '../application/GeneratedPuzzleCode'
import type { GeneratedPuzzle } from '@sudokufun/core/generator'
import { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { SudokuGrid } from '@sudokufun/core/model'
import { GeneratedPuzzleDatabase } from './GeneratedPuzzleDatabase'
import {
  generatedPuzzleRecordSchema,
  type GeneratedPuzzleRecord,
} from './generatedPuzzleModels'

export class GeneratedPuzzleRepository {
  private readonly database: GeneratedPuzzleDatabase

  public constructor(database = new GeneratedPuzzleDatabase()) {
    this.database = database
  }

  public async save(puzzle: GeneratedPuzzle, createdAt = Date.now()): Promise<PuzzleDefinition> {
    const code = new GeneratedPuzzleCode(puzzle.difficulty, puzzle.seed).toString()
    const record: GeneratedPuzzleRecord = {
      code,
      seed: puzzle.seed.toString(),
      difficulty: puzzle.difficulty,
      givens: puzzle.givens.toString(),
      solution: puzzle.solution.toString(),
      effortScore: puzzle.effortScore,
      hardestTechniqueId: puzzle.hardestTechniqueId,
      maximumChainDepth: puzzle.maximumChainDepth,
      techniqueHistogram: puzzle.techniqueHistogram,
      techniqueVersion: TECHNIQUE_CATALOG_VERSION,
      generatorVersion: GENERATED.generatorVersion,
      createdAt,
    }
    await this.saveRecord(record)
    return this.toPuzzle(record)
  }

  public async saveRecord(value: GeneratedPuzzleRecord): Promise<void> {
    const record = generatedPuzzleRecordSchema.parse(value)
    this.assertIdentity(record)
    this.toPuzzle(record)
    await this.database.puzzles.put(record)
  }

  public async getRecord(code: string): Promise<GeneratedPuzzleRecord | undefined> {
    const value = await this.database.puzzles.get(code)
    if (value === undefined) return undefined
    const record = generatedPuzzleRecordSchema.parse(value)
    this.assertIdentity(record)
    return record
  }

  public async getPuzzle(code: string): Promise<PuzzleDefinition | undefined> {
    const record = await this.getRecord(code)
    return record === undefined ? undefined : this.toPuzzle(record)
  }

  public async getAll(): Promise<readonly GeneratedPuzzleRecord[]> {
    const values = await this.database.puzzles.orderBy('createdAt').reverse().toArray()
    return values.map((value) => {
      const record = generatedPuzzleRecordSchema.parse(value)
      this.assertIdentity(record)
      this.toPuzzle(record)
      return record
    })
  }

  public async close(): Promise<void> {
    this.database.close()
  }

  private assertIdentity(record: GeneratedPuzzleRecord): void {
    const code = GeneratedPuzzleCode.parse(record.code)
    if (code.difficulty !== record.difficulty || code.seed.toString() !== record.seed) {
      throw new Error('Generated puzzle record does not match its code.')
    }
  }

  private toPuzzle(record: GeneratedPuzzleRecord): PuzzleDefinition {
    return new PuzzleDefinition(
      SudokuGrid.fromString(record.givens),
      SudokuGrid.fromString(record.solution),
      {
        difficulty: record.difficulty,
        effortScore: record.effortScore,
        hardestTechniqueId: record.hardestTechniqueId,
        maximumChainDepth: record.maximumChainDepth,
        techniqueHistogram: record.techniqueHistogram,
        techniqueVersion: record.techniqueVersion,
      },
      record.code,
    )
  }
}