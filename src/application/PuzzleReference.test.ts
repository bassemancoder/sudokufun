import { describe, expect, it } from 'vitest'
import { parsePuzzleReference } from './PuzzleReference'

describe('parsePuzzleReference', () => {
  it('parses official puzzle codes with their forgiving input rules', () => {
    const reference = parsePuzzleReference('m00001')

    expect(reference.kind).toBe('official')
    expect(reference.code.toString()).toBe('M-00001')
  })

  it('parses versioned generated puzzle codes', () => {
    const reference = parsePuzzleReference('g1-m-2l2rpisx')

    expect(reference.kind).toBe('generated')
    expect(reference.code.toString()).toBe('G1-M-2L2RPISX')
  })
})