import { describe, expect, it } from 'vitest'
import { PRNG } from '../constants'
import { GeneratedPuzzleCode } from './GeneratedPuzzleCode'

describe('GeneratedPuzzleCode', () => {
  it('round-trips a versioned difficulty and base36 seed', () => {
    const code = new GeneratedPuzzleCode('medium', 202_608_230_001n)

    expect(code.toString()).toBe('G1-M-2L2RPISX')
    expect(GeneratedPuzzleCode.parse(code.toString())).toEqual(code)
  })

  it('supports the full unsigned 64-bit seed range', () => {
    const code = new GeneratedPuzzleCode('impossible', PRNG.mask64)

    expect(GeneratedPuzzleCode.parse(code.toString()).seed).toBe(PRNG.mask64)
  })

  it.each([
    'G2-M-ABC',
    'G1-Z-ABC',
    'G1-M-',
    'G1-M-3W5E11264SGSG',
  ])('rejects invalid generated code %s', (value) => {
    expect(() => GeneratedPuzzleCode.parse(value)).toThrow()
  })
})