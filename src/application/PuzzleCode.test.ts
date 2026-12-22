import { describe, expect, it } from 'vitest'
import { DIFFICULTY_PREFIX, type Difficulty } from '../constants'
import { PuzzleCode } from './PuzzleCode'

const CASES: readonly (readonly [Difficulty, string])[] = [
  ['entry', 'N'],
  ['easy', 'E'],
  ['medium', 'M'],
  ['hard', 'H'],
  ['expert', 'X'],
  ['master', 'R'],
  ['impossible', 'I'],
]

describe('PuzzleCode', () => {
  it.each(CASES)('round-trips %s through prefix %s', (difficulty, prefix) => {
    const code = new PuzzleCode(difficulty, 42)

    expect(code.toString()).toBe(`${prefix}-00042`)
    expect(PuzzleCode.parse(code.toString())).toEqual(code)
    expect(PuzzleCode.parse(code.toString().toLowerCase())).toEqual(code)
    expect(DIFFICULTY_PREFIX[difficulty]).toBe(prefix)
  })

  it('rejects unknown prefixes and out-of-range indexes', () => {
    expect(() => PuzzleCode.parse('Q-00001')).toThrow()
    expect(() => PuzzleCode.parse('N-00000')).toThrow()
    expect(() => PuzzleCode.parse('I-10001')).toThrow()
  })
})