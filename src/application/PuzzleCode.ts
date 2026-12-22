import { CATALOG, DIFFICULTIES, DIFFICULTY_PREFIX, UI, type Difficulty } from '../constants'

export class PuzzleCode {
  public readonly difficulty: Difficulty
  public readonly index: number

  public constructor(difficulty: Difficulty, index: number) {
    this.difficulty = difficulty
    this.index = index
  }

  public static parse(value: string): PuzzleCode {
    const normalized = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const prefix = normalized.slice(0, 1)
    const difficulty = DIFFICULTIES.find((candidate) => DIFFICULTY_PREFIX[candidate] === prefix)
    const indexText = normalized.slice(1)

    if (difficulty === undefined || indexText.length !== UI.codeIndexWidth) {
      throw new Error('Puzzle code must contain a difficulty and five-digit index.')
    }

    const index = Number(indexText)
    if (!Number.isInteger(index) || index < 1 || index > CATALOG.maximumPuzzlesPerDifficulty) {
      throw new Error(`Puzzle index must be between 1 and ${CATALOG.maximumPuzzlesPerDifficulty}.`)
    }

    return new PuzzleCode(difficulty, index)
  }

  public toString(): string {
    return `${DIFFICULTY_PREFIX[this.difficulty]}-${String(this.index).padStart(UI.codeIndexWidth, '0')}`
  }
}