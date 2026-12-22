import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOGICAL_TECHNIQUE_IDS,
  LAST_RESORT_LOGICAL_TECHNIQUE_IDS,
} from '@sudokufun/core/logic'
import { TechniqueRegistry } from '@sudokufun/core/logic'
import { TechniqueSourceRegistry } from './TechniqueSourceRegistry'

describe('TechniqueSourceRegistry', () => {
  it('provides one public reference for every curriculum technique', () => {
    const techniques = new TechniqueRegistry().getAll()
    const sources = new TechniqueSourceRegistry().getAll()

    expect(sources).toHaveLength(techniques.length)
    expect(new Set(sources.map((item) => item.techniqueId)).size).toBe(techniques.length)
    sources.forEach((source) => expect(source.url).toMatch(/^https?:\/\//))
  })

  it('allows only source-verified techniques in executable solver profiles', () => {
    const sources = new TechniqueSourceRegistry()
    const executableTechniqueIds = [
      ...DEFAULT_LOGICAL_TECHNIQUE_IDS,
      ...LAST_RESORT_LOGICAL_TECHNIQUE_IDS,
    ]

    executableTechniqueIds.forEach((techniqueId) => {
      expect(sources.isVerified(techniqueId), techniqueId).toBe(true)
    })
  })
})