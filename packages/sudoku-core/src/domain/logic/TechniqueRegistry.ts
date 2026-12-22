import type { Difficulty } from '../../constants'

export const TECHNIQUE_IDS = {
  nakedSingle: 'naked-single',
  hiddenSingle: 'hidden-single',
  blockElimination: 'block-elimination',
  nakedPair: 'naked-pair',
  hiddenPair: 'hidden-pair',
  nakedTriple: 'naked-triple',
  hiddenTriple: 'hidden-triple',
  nakedQuad: 'naked-quad',
  hiddenQuad: 'hidden-quad',
  xWing: 'x-wing',
  finnedXWing: 'finned-x-wing',
  sashimiXWing: 'sashimi-x-wing',
  xyWing: 'xy-wing',
  xyzWing: 'xyz-wing',
  skyscraper: 'skyscraper',
  twoStringKite: 'two-string-kite',
  wxyzWing: 'wxyz-wing',
  bug: 'bivalue-universal-grave',
  swordfish: 'swordfish',
  finnedSwordfish: 'finned-swordfish',
  sashimiSwordfish: 'sashimi-swordfish',
  jellyfish: 'jellyfish',
  finnedJellyfish: 'finned-jellyfish',
  sashimiJellyfish: 'sashimi-jellyfish',
  uniqueRectangle: 'unique-rectangle',
  tridagons: 'tridagons',
  dynamicStrongChain: 'dynamic-strong-chain',
  wWing: 'w-wing',
  xyChain: 'xy-chain',
  hiddenUniqueRectangle: 'hidden-unique-rectangle',
  simpleColoring: 'simple-coloring',
  groupedChain: 'grouped-chain',
  emptyRectangle: 'empty-rectangle',
  bidirectionalRectangle: 'bidirectional-rectangle',
  cellForcingChain: 'cell-forcing-chain',
  unitForcingChain: 'unit-forcing-chain',
  contradictionForcingChain: 'contradiction-forcing-chain',
  multiColoring: 'multi-coloring',
  juniorExocet: 'junior-exocet',
  fireworks: 'fireworks',
  sueDeCoq: 'sue-de-coq',
  skLoop: 'sk-loop',
  almostLockedSet: 'almost-locked-set',
  alsXyWing: 'als-xy-wing',
} as const

export type TechniqueId = (typeof TECHNIQUE_IDS)[keyof typeof TECHNIQUE_IDS]
export type LessonSection = 'basic' | 'intermediate' | 'advanced' | 'expert' | 'master'

export interface TechniqueDefinition {
  readonly id: TechniqueId
  readonly lessonNumber: number
  readonly name: string
  readonly section: LessonSection
  readonly difficulty: Exclude<Difficulty, 'impossible'>
  readonly priority: number
  readonly effortWeight: number
  readonly prerequisites: readonly TechniqueId[]
  readonly uniquenessDependent: boolean
}

const DEFINITIONS: readonly TechniqueDefinition[] = [
  definition(TECHNIQUE_IDS.nakedSingle, 1, 'Single Candidate', 'basic', 'entry', [], 1),
  definition(TECHNIQUE_IDS.hiddenSingle, 2, 'Hidden Single', 'basic', 'easy', [TECHNIQUE_IDS.nakedSingle], 3),
  definition(TECHNIQUE_IDS.blockElimination, 3, 'Block Elimination', 'basic', 'easy', [TECHNIQUE_IDS.hiddenSingle], 4),
  definition(TECHNIQUE_IDS.nakedPair, 4, 'Naked Pair', 'intermediate', 'medium', [TECHNIQUE_IDS.blockElimination], 8),
  definition(TECHNIQUE_IDS.hiddenPair, 5, 'Hidden Pair', 'intermediate', 'medium', [TECHNIQUE_IDS.nakedPair], 8),
  definition(TECHNIQUE_IDS.nakedTriple, 6, 'Naked Triple', 'intermediate', 'medium', [TECHNIQUE_IDS.nakedPair], 10),
  definition(TECHNIQUE_IDS.hiddenTriple, 7, 'Hidden Triple', 'intermediate', 'medium', [TECHNIQUE_IDS.hiddenPair], 10),
  definition(TECHNIQUE_IDS.nakedQuad, 8, 'Naked Quad', 'intermediate', 'medium', [TECHNIQUE_IDS.nakedTriple], 12),
  definition(TECHNIQUE_IDS.hiddenQuad, 9, 'Hidden Quad', 'intermediate', 'medium', [TECHNIQUE_IDS.hiddenTriple], 12),
  definition(TECHNIQUE_IDS.xWing, 10, 'X-Wing', 'intermediate', 'medium', [TECHNIQUE_IDS.blockElimination], 12),
  definition(TECHNIQUE_IDS.finnedXWing, 11, 'Finned X-Wing', 'intermediate', 'medium', [TECHNIQUE_IDS.xWing], 14),
  definition(TECHNIQUE_IDS.sashimiXWing, 12, 'Sashimi X-Wing', 'intermediate', 'medium', [TECHNIQUE_IDS.finnedXWing], 14),
  definition(TECHNIQUE_IDS.xyWing, 13, 'XY-Wing', 'intermediate', 'medium', [TECHNIQUE_IDS.nakedPair], 14),
  definition(TECHNIQUE_IDS.xyzWing, 14, 'XYZ-Wing', 'intermediate', 'medium', [TECHNIQUE_IDS.xyWing], 16),
  definition(TECHNIQUE_IDS.wxyzWing, 15, 'WXYZ-Wing', 'advanced', 'hard', [TECHNIQUE_IDS.xyzWing], 20),
  definition(TECHNIQUE_IDS.bug, 16, 'Bivalue Universal Grave', 'advanced', 'hard', [TECHNIQUE_IDS.hiddenPair], 20, true),
  definition(TECHNIQUE_IDS.swordfish, 17, 'Swordfish', 'advanced', 'hard', [TECHNIQUE_IDS.xWing], 20),
  definition(TECHNIQUE_IDS.finnedSwordfish, 18, 'Finned Swordfish', 'advanced', 'hard', [TECHNIQUE_IDS.swordfish], 24),
  definition(TECHNIQUE_IDS.sashimiSwordfish, 19, 'Sashimi Swordfish', 'advanced', 'hard', [TECHNIQUE_IDS.finnedSwordfish], 24),
  definition(TECHNIQUE_IDS.jellyfish, 20, 'Jellyfish', 'advanced', 'hard', [TECHNIQUE_IDS.swordfish], 26),
  definition(TECHNIQUE_IDS.uniqueRectangle, 21, 'Unique Rectangle', 'advanced', 'hard', [TECHNIQUE_IDS.nakedPair], 22, true),
  definition(TECHNIQUE_IDS.tridagons, 22, 'Tridagons', 'advanced', 'hard', [TECHNIQUE_IDS.uniqueRectangle], 26),
  definition(TECHNIQUE_IDS.dynamicStrongChain, 23, 'Dynamic Strong Chain', 'advanced', 'hard', [TECHNIQUE_IDS.wxyzWing], 28),
  definition(TECHNIQUE_IDS.wWing, 24, 'W-Wing', 'advanced', 'hard', [TECHNIQUE_IDS.xyWing], 22),
  definition(TECHNIQUE_IDS.xyChain, 25, 'XY-Chain', 'advanced', 'hard', [TECHNIQUE_IDS.xyWing], 24),
  definition(TECHNIQUE_IDS.hiddenUniqueRectangle, 26, 'Hidden Unique Rectangle', 'advanced', 'hard', [TECHNIQUE_IDS.uniqueRectangle], 24, true),
  definition(TECHNIQUE_IDS.groupedChain, 27, 'Grouped Chain', 'expert', 'expert', [TECHNIQUE_IDS.dynamicStrongChain], 50),
  definition(TECHNIQUE_IDS.emptyRectangle, 28, 'Empty Rectangle', 'expert', 'expert', [TECHNIQUE_IDS.groupedChain], 50),
  definition(TECHNIQUE_IDS.bidirectionalRectangle, 29, 'Bidirectional Rectangle', 'expert', 'expert', [TECHNIQUE_IDS.hiddenUniqueRectangle], 52, true),
  definition(TECHNIQUE_IDS.cellForcingChain, 30, 'Cell Forcing Chains', 'expert', 'expert', [TECHNIQUE_IDS.dynamicStrongChain], 56),
  definition(TECHNIQUE_IDS.unitForcingChain, 31, 'Unit Forcing Chains', 'expert', 'expert', [TECHNIQUE_IDS.cellForcingChain], 58),
  definition(TECHNIQUE_IDS.contradictionForcingChain, 32, 'Contradiction Forcing Chains', 'expert', 'expert', [TECHNIQUE_IDS.unitForcingChain], 60),
  definition(TECHNIQUE_IDS.multiColoring, 33, 'Multi Coloring', 'expert', 'expert', [TECHNIQUE_IDS.groupedChain], 54),
  definition(TECHNIQUE_IDS.juniorExocet, 34, 'Junior Exocet', 'expert', 'expert', [TECHNIQUE_IDS.groupedChain], 64),
  definition(TECHNIQUE_IDS.fireworks, 35, 'Fireworks', 'expert', 'expert', [TECHNIQUE_IDS.juniorExocet], 64),
  definition(TECHNIQUE_IDS.sueDeCoq, 36, 'Sue de Coq', 'master', 'master', [TECHNIQUE_IDS.hiddenQuad], 120),
  definition(TECHNIQUE_IDS.skLoop, 37, 'SK Loop', 'master', 'master', [TECHNIQUE_IDS.groupedChain], 130),
  definition(TECHNIQUE_IDS.almostLockedSet, 38, 'Almost Locked Set', 'master', 'master', [TECHNIQUE_IDS.hiddenQuad], 110),
  definition(TECHNIQUE_IDS.skyscraper, 39, 'Skyscraper', 'intermediate', 'medium', [TECHNIQUE_IDS.xWing], 14),
  definition(TECHNIQUE_IDS.twoStringKite, 40, 'Two-String Kite', 'intermediate', 'medium', [TECHNIQUE_IDS.skyscraper], 14),
  definition(TECHNIQUE_IDS.finnedJellyfish, 41, 'Finned Jellyfish', 'advanced', 'hard', [TECHNIQUE_IDS.jellyfish], 28),
  definition(TECHNIQUE_IDS.sashimiJellyfish, 42, 'Sashimi Jellyfish', 'advanced', 'hard', [TECHNIQUE_IDS.finnedJellyfish], 28),
  definition(TECHNIQUE_IDS.simpleColoring, 43, 'Simple Coloring', 'advanced', 'hard', [TECHNIQUE_IDS.xWing], 28),
  definition(TECHNIQUE_IDS.alsXyWing, 44, 'ALS-XY-Wing', 'master', 'master', [TECHNIQUE_IDS.almostLockedSet], 125),
]

export class TechniqueRegistry {
  private readonly byId = new Map(DEFINITIONS.map((item) => [item.id, item]))

  public getAll(): readonly TechniqueDefinition[] {
    return DEFINITIONS
  }

  public get(id: TechniqueId): TechniqueDefinition {
    const item = this.byId.get(id)
    if (item === undefined) throw new Error(`Unknown technique: ${id}`)
    return item
  }

  public getBySection(section: LessonSection): readonly TechniqueDefinition[] {
    return DEFINITIONS.filter((item) => item.section === section)
  }
}

function definition(
  id: TechniqueId,
  lessonNumber: number,
  name: string,
  section: LessonSection,
  difficulty: Exclude<Difficulty, 'impossible'>,
  prerequisites: readonly TechniqueId[],
  effortWeight: number,
  uniquenessDependent = false,
): TechniqueDefinition {
  return {
    id,
    lessonNumber,
    name,
    section,
    difficulty,
    priority: lessonNumber,
    effortWeight,
    prerequisites,
    uniquenessDependent,
  }
}