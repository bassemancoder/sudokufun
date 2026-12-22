import type { Difficulty } from '../src/constants.js'
import {
  TECHNIQUE_IDS,
  type TechniqueId,
} from '@sudokufun/core/logic'

export type BalancedCatalogDifficulty = Extract<Difficulty, 'medium' | 'hard' | 'expert'>

export type CatalogTechniqueFamilyId =
  | 'subsets'
  | 'fish'
  | 'single-digit-patterns'
  | 'wings'
  | 'chains'
  | 'uniqueness'
  | 'coloring'
  | 'patterns'

export interface CatalogTechniqueFamily {
  readonly id: CatalogTechniqueFamilyId
  readonly techniques: readonly TechniqueId[]
}

export const BALANCED_CATALOG_DIFFICULTIES: readonly BalancedCatalogDifficulty[] = [
  'medium',
  'hard',
  'expert',
]

/** How many preceding puzzles a featured family may not repeat within. */
export const CATALOG_FAMILY_REPEAT_WINDOW: Readonly<
  Record<BalancedCatalogDifficulty, number>
> = {
  medium: 3,
  hard: 3,
  expert: 2,
}

/** How many preceding puzzles a featured technique may not repeat within. */
export const CATALOG_TECHNIQUE_REPEAT_WINDOW: Readonly<
  Record<BalancedCatalogDifficulty, number>
> = {
  medium: 6,
  hard: 6,
  expert: 3,
}

const FAMILIES: Readonly<Record<BalancedCatalogDifficulty, readonly CatalogTechniqueFamily[]>> = {
  medium: [
    family('subsets', [
      TECHNIQUE_IDS.nakedPair,
      TECHNIQUE_IDS.hiddenPair,
      TECHNIQUE_IDS.nakedTriple,
      TECHNIQUE_IDS.hiddenTriple,
      TECHNIQUE_IDS.nakedQuad,
      TECHNIQUE_IDS.hiddenQuad,
    ]),
    family('fish', [
      TECHNIQUE_IDS.xWing,
      TECHNIQUE_IDS.finnedXWing,
      TECHNIQUE_IDS.sashimiXWing,
    ]),
    family('single-digit-patterns', [
      TECHNIQUE_IDS.skyscraper,
      TECHNIQUE_IDS.twoStringKite,
    ]),
    family('wings', [
      TECHNIQUE_IDS.xyWing,
      TECHNIQUE_IDS.xyzWing,
    ]),
  ],
  hard: [
    family('wings', [
      TECHNIQUE_IDS.wxyzWing,
      TECHNIQUE_IDS.wWing,
    ]),
    family('fish', [
      TECHNIQUE_IDS.swordfish,
      TECHNIQUE_IDS.finnedSwordfish,
      TECHNIQUE_IDS.sashimiSwordfish,
      TECHNIQUE_IDS.jellyfish,
      TECHNIQUE_IDS.finnedJellyfish,
      TECHNIQUE_IDS.sashimiJellyfish,
    ]),
    family('chains', [TECHNIQUE_IDS.xyChain]),
    family('uniqueness', [
      TECHNIQUE_IDS.bug,
      TECHNIQUE_IDS.uniqueRectangle,
      TECHNIQUE_IDS.tridagons,
      TECHNIQUE_IDS.hiddenUniqueRectangle,
    ]),
    family('coloring', [TECHNIQUE_IDS.simpleColoring]),
  ],
  expert: [
    family('chains', [TECHNIQUE_IDS.groupedChain]),
    family('coloring', [TECHNIQUE_IDS.multiColoring]),
    family('patterns', [
      TECHNIQUE_IDS.emptyRectangle,
      TECHNIQUE_IDS.juniorExocet,
      TECHNIQUE_IDS.fireworks,
    ]),
  ],
}

export function getCatalogTechniqueFamilies(
  difficulty: BalancedCatalogDifficulty,
): readonly CatalogTechniqueFamily[] {
  return FAMILIES[difficulty]
}

export function getCatalogTechniqueFamily(
  difficulty: BalancedCatalogDifficulty,
  techniqueId: TechniqueId,
): CatalogTechniqueFamily | null {
  return FAMILIES[difficulty].find((item) => item.techniques.includes(techniqueId)) ?? null
}

export function getEligibleCatalogTechniques(
  difficulty: BalancedCatalogDifficulty,
  histogram: Readonly<Partial<Record<TechniqueId, number>>>,
): readonly TechniqueId[] {
  return FAMILIES[difficulty].flatMap((item) =>
    item.techniques.filter((techniqueId) => (histogram[techniqueId] ?? 0) > 0),
  )
}

function family(
  id: CatalogTechniqueFamilyId,
  techniques: readonly TechniqueId[],
): CatalogTechniqueFamily {
  return { id, techniques }
}
