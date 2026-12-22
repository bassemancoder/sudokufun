import { describe, expect, it } from 'vitest'
import { DEFAULT_LOGICAL_TECHNIQUE_IDS } from '@sudokufun/core/logic'
import {
  TECHNIQUE_IDS,
  TechniqueRegistry,
  type TechniqueId,
} from '@sudokufun/core/logic'
import { selectFairCatalogCandidates, type FairCatalogCandidate } from './catalog-fair-selector'
import {
  BALANCED_CATALOG_DIFFICULTIES,
  CATALOG_FAMILY_REPEAT_WINDOW,
  CATALOG_TECHNIQUE_REPEAT_WINDOW,
  getCatalogTechniqueFamilies,
} from './catalog-technique-families'

interface Candidate extends FairCatalogCandidate {
  readonly value: number
}

describe('catalog technique families', () => {
  it.each(BALANCED_CATALOG_DIFFICULTIES)(
    'maps every active exact-tier %s technique exactly once',
    (difficulty) => {
      const registry = new TechniqueRegistry()
      const activeTechniqueIds = DEFAULT_LOGICAL_TECHNIQUE_IDS
        .filter((techniqueId) => registry.get(techniqueId).difficulty === difficulty)
        .sort()
      const mappedTechniqueIds = getCatalogTechniqueFamilies(difficulty)
        .flatMap((family) => family.techniques)
        .sort()

      expect(mappedTechniqueIds).toEqual(activeTechniqueIds)
      expect(new Set(mappedTechniqueIds)).toHaveLength(mappedTechniqueIds.length)
    },
  )
})

describe('selectFairCatalogCandidates', () => {
  it('balances families equally when candidate supply permits', () => {
    const candidates = [
      ...candidatesFor('subset', TECHNIQUE_IDS.nakedPair, 3),
      ...candidatesFor('fish', TECHNIQUE_IDS.xWing, 3),
      ...candidatesFor('pattern', TECHNIQUE_IDS.skyscraper, 3),
      ...candidatesFor('wing', TECHNIQUE_IDS.xyWing, 3),
    ]

    const selected = selectFairCatalogCandidates('medium', candidates, 8)

    expect(countBy(selected.map((item) => item.featuredFamilyId))).toEqual({
      subsets: 2,
      fish: 2,
      'single-digit-patterns': 2,
      wings: 2,
    })
  })

  it('uses available supply instead of stalling on a depleted family', () => {
    const candidates = [
      ...candidatesFor('subset', TECHNIQUE_IDS.nakedPair, 5),
      ...candidatesFor('wing', TECHNIQUE_IDS.xyWing, 1),
    ]

    const selected = selectFairCatalogCandidates('medium', candidates, 4)

    expect(countBy(selected.map((item) => item.featuredFamilyId))).toEqual({
      wings: 1,
      subsets: 3,
    })
  })

  it('balances named techniques within the selected family', () => {
    const candidates = Array.from({ length: 6 }, (_, index) => candidate(
      `subset-${index}`,
      [TECHNIQUE_IDS.nakedPair, TECHNIQUE_IDS.hiddenPair],
      index,
    ))

    const selected = selectFairCatalogCandidates('medium', candidates, candidates.length)

    expect(countBy(selected.map((item) => item.featuredTechniqueId))).toEqual({
      'naked-pair': 3,
      'hidden-pair': 3,
    })
  })

  it('uses distinct source lineages before transformed variants', () => {
    const candidates = [
      { ...candidate('a-1', [TECHNIQUE_IDS.nakedPair], 1), lineageKey: 'a' },
      { ...candidate('a-2', [TECHNIQUE_IDS.nakedPair], 2), lineageKey: 'a' },
      { ...candidate('b-1', [TECHNIQUE_IDS.nakedPair], 3), lineageKey: 'b' },
    ]

    const selected = selectFairCatalogCandidates('medium', candidates, 2)

    expect(selected.map((item) => item.candidate.lineageKey)).toEqual(['a', 'b'])
  })

  it('is deterministic when worker results arrive in a different order', () => {
    const candidates = [
      candidate('c', [TECHNIQUE_IDS.nakedPair, TECHNIQUE_IDS.xyWing], 3),
      candidate('a', [TECHNIQUE_IDS.xWing], 1),
      candidate('d', [TECHNIQUE_IDS.skyscraper], 4),
      candidate('b', [TECHNIQUE_IDS.hiddenPair], 2),
    ]

    const first = summarize(selectFairCatalogCandidates('medium', candidates, 4))
    const second = summarize(selectFairCatalogCandidates('medium', [...candidates].reverse(), 4))

    expect(second).toEqual(first)
  })

  it('rejects a target larger than the eligible candidate pool', () => {
    const candidates = [candidate('entry-only', [TECHNIQUE_IDS.nakedSingle], 1)]

    expect(() => selectFairCatalogCandidates('medium', candidates, 1)).toThrow(
      '0 candidates with eligible techniques',
    )
  })
})

describe('catalog no-repeat window', () => {
  it('never repeats a featured family within the no-repeat window', () => {
    const candidates = [
      ...candidatesFor('subset', TECHNIQUE_IDS.nakedPair, 5),
      ...candidatesFor('fish', TECHNIQUE_IDS.xWing, 5),
      ...candidatesFor('pattern', TECHNIQUE_IDS.skyscraper, 5),
      ...candidatesFor('wing', TECHNIQUE_IDS.xyWing, 5),
    ]

    const selected = selectFairCatalogCandidates('medium', candidates, 16)

    expect(countWindowRepeats(
      selected.map((item) => item.featuredFamilyId),
      CATALOG_FAMILY_REPEAT_WINDOW.medium,
    )).toBe(0)
  })

  it('never repeats a featured technique within the no-repeat window', () => {
    const candidates = [
      ...candidatesFor('np', TECHNIQUE_IDS.nakedPair, 4),
      ...candidatesFor('hp', TECHNIQUE_IDS.hiddenPair, 4),
      ...candidatesFor('xw', TECHNIQUE_IDS.xWing, 4),
      ...candidatesFor('fx', TECHNIQUE_IDS.finnedXWing, 4),
      ...candidatesFor('sky', TECHNIQUE_IDS.skyscraper, 4),
      ...candidatesFor('kite', TECHNIQUE_IDS.twoStringKite, 4),
      ...candidatesFor('xy', TECHNIQUE_IDS.xyWing, 4),
      ...candidatesFor('xyz', TECHNIQUE_IDS.xyzWing, 4),
    ]

    const selected = selectFairCatalogCandidates('medium', candidates, 16)

    expect(countWindowRepeats(
      selected.map((item) => item.featuredTechniqueId),
      CATALOG_TECHNIQUE_REPEAT_WINDOW.medium,
    )).toBe(0)
  })

  it('relaxes the no-repeat window when only one family has supply', () => {
    const candidates = candidatesFor('subset', TECHNIQUE_IDS.nakedPair, 5)

    const selected = selectFairCatalogCandidates('medium', candidates, 5)

    expect(selected).toHaveLength(5)
    expect(new Set(selected.map((item) => item.featuredFamilyId))).toEqual(new Set(['subsets']))
  })
})

function candidatesFor(
  prefix: string,
  techniqueId: TechniqueId,
  count: number,
): Candidate[] {
  return Array.from({ length: count }, (_, index) =>
    candidate(`${prefix}-${index}`, [techniqueId], index),
  )
}

function candidate(
  sourceKey: string,
  techniqueIds: readonly TechniqueId[],
  value: number,
): Candidate {
  return {
    sourceKey,
    value,
    techniqueHistogram: Object.fromEntries(
      techniqueIds.map((techniqueId) => [techniqueId, 1]),
    ),
  }
}

function countBy(values: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1
  return counts
}

function countWindowRepeats(values: readonly string[], window: number): number {
  return values.filter(
    (value, index) => values.slice(Math.max(0, index - window), index).includes(value),
  ).length
}

function summarize(
  selections: ReturnType<typeof selectFairCatalogCandidates<Candidate>>,
): readonly string[] {
  return selections.map((selection) =>
    `${selection.candidate.sourceKey}:${selection.featuredFamilyId}:${selection.featuredTechniqueId}`,
  )
}