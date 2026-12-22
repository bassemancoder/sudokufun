import { describe, expect, it } from 'vitest'
import { DIFFICULTIES } from '../../constants'
import { TECHNIQUE_IDS, TechniqueRegistry } from './TechniqueRegistry'

describe('TechniqueRegistry', () => {
  it('contains 44 unique, contiguous, canonically ordered lessons', () => {
    const techniques = new TechniqueRegistry().getAll()

    expect(techniques).toHaveLength(44)
    expect(new Set(techniques.map((item) => item.id)).size).toBe(44)
    expect(techniques.map((item) => item.lessonNumber)).toEqual(
      Array.from({ length: 44 }, (_, index) => index + 1),
    )
    expect(techniques.map((item) => item.priority)).toEqual(
      Array.from({ length: 44 }, (_, index) => index + 1),
    )
  })

  it('uses only registered prerequisites from earlier lessons', () => {
    const registry = new TechniqueRegistry()
    const techniques = registry.getAll()

    for (const technique of techniques) {
      for (const prerequisiteId of technique.prerequisites) {
        expect(registry.get(prerequisiteId).lessonNumber).toBeLessThan(technique.lessonNumber)
      }
    }
  })

  it('covers every executable tier and excludes Impossible from techniques', () => {
    const techniques = new TechniqueRegistry().getAll()
    const coveredDifficulties = new Set(techniques.map((item) => item.difficulty))

    expect(coveredDifficulties).toEqual(new Set(DIFFICULTIES.filter((item) => item !== 'impossible')))
    expect(registryName(TECHNIQUE_IDS.bug)).toBe('Bivalue Universal Grave')
  })
})

function registryName(id: (typeof TECHNIQUE_IDS)[keyof typeof TECHNIQUE_IDS]): string {
  return new TechniqueRegistry().get(id).name
}