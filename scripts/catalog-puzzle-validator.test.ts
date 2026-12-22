import { describe, expect, it } from 'vitest'
import type { CatalogPuzzle } from '../src/data/catalogSchemas'
import { CatalogPuzzleValidator } from './catalog-puzzle-validator'

const puzzle: CatalogPuzzle = {
  givens: '000100030700009081080530900100070000490621078000090006009058040850700009040006000',
  solution: '964182735735469281281537964126875493493621578578394126619258347852743619347916852',
  effortScore: 130,
  hardestTechniqueId: 'skyscraper',
  featuredTechniqueId: 'skyscraper',
  maximumChainDepth: 0,
  techniqueHistogram: { 'naked-single': 35, 'naked-pair': 1, skyscraper: 3 },
  seed: '2202608230010',
}

describe('CatalogPuzzleValidator featured techniques', () => {
  const validator = new CatalogPuzzleValidator()

  it('accepts an exact-tier featured technique present in the trace', () => {
    expect(() => validator.validateStructure(puzzle, 'medium', true)).not.toThrow()
  })

  it('rejects medium puzzles without enough varied medium steps', () => {
    expect(() => validator.validateStructure({
      ...puzzle,
      techniqueHistogram: { 'naked-single': 40, 'naked-pair': 1, skyscraper: 1 },
    }, 'medium', true)).toThrow(
      'has 2 tier steps across 2 tier techniques and does not satisfy its profile',
    )
  })

  it('requires featured techniques for balanced active-catalog tiers', () => {
    expect(() => validator.validateStructure({
      ...puzzle,
      featuredTechniqueId: undefined,
    }, 'medium', true)).toThrow('missing its featured technique')
  })

  it('rejects a featured technique from another tier', () => {
    expect(() => validator.validateStructure({
      ...puzzle,
      featuredTechniqueId: 'grouped-chain',
      techniqueHistogram: { ...puzzle.techniqueHistogram, 'grouped-chain': 1 },
    }, 'medium', true)).toThrow('does not belong to the puzzle difficulty')
  })

  it('rejects a featured technique absent from the stored trace', () => {
    expect(() => validator.validateStructure({
      ...puzzle,
      techniqueHistogram: { 'naked-single': 35, 'naked-pair': 2, 'x-wing': 1 },
    }, 'medium', true)).toThrow('not present in the puzzle trace')
  })

  it('forbids featured techniques on untargeted tiers', () => {
    expect(() => validator.validateStructure(puzzle, 'master', true)).toThrow(
      'master puzzles cannot have a featured technique',
    )
  })
})
