import { DIFFICULTIES, DIFFICULTY_PREFIX, GENERATED, PRNG, type Difficulty } from '../constants'

const MINIMUM_SEED = 0n
const BASE_NUMBER = 36
const BASE = BigInt(BASE_NUMBER)

export class GeneratedPuzzleCode {
  public readonly difficulty: Difficulty
  public readonly seed: bigint

  public constructor(difficulty: Difficulty, seed: bigint) {
    if (seed < MINIMUM_SEED || seed > PRNG.mask64) {
      throw new Error('Generated puzzle seed must be an unsigned 64-bit integer.')
    }
    this.difficulty = difficulty
    this.seed = seed
  }

  public static parse(value: string): GeneratedPuzzleCode {
    const match = /^G1-([A-Z])-([0-9A-Z]+)$/.exec(value.trim().toUpperCase())
    if (match === null) {
      throw new Error('Generated puzzle code must use the format G1-M-SEED.')
    }

    const difficulty = DIFFICULTIES.find(
      (candidate) => DIFFICULTY_PREFIX[candidate] === match[1],
    )
    if (difficulty === undefined) {
      throw new Error('Generated puzzle code contains an unknown difficulty.')
    }

    return new GeneratedPuzzleCode(difficulty, this.parseSeed(match[2]))
  }

  public toString(): string {
    return `${GENERATED.codeVersion}-${DIFFICULTY_PREFIX[this.difficulty]}-${this.seed.toString(BASE_NUMBER).toUpperCase()}`
  }

  private static parseSeed(value: string): bigint {
    let seed = 0n
    for (const character of value) {
      const digit = BigInt(Number.parseInt(character, BASE_NUMBER))
      seed = seed * BASE + digit
      if (seed > PRNG.mask64) {
        throw new Error('Generated puzzle seed must be an unsigned 64-bit integer.')
      }
    }
    return seed
  }
}