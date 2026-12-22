import { TECHNIQUE_IDS, type TechniqueId } from '@sudokufun/core/logic'

export type TechniqueSourceStatus = 'verified' | 'pending-review'

export interface TechniqueSource {
  readonly techniqueId: TechniqueId
  readonly status: TechniqueSourceStatus
  readonly title: string
  readonly url: string
  readonly scope: string
}

const HODOKU = 'HoDoKu solving guide'
const SUDOKU_WIKI = 'SudokuWiki strategy guide'

const SOURCES: readonly TechniqueSource[] = [
  source(TECHNIQUE_IDS.nakedSingle, HODOKU, 'https://hodoku.sourceforge.net/en/tech_singles.php#n1', 'Naked Single definition and examples.'),
  source(TECHNIQUE_IDS.hiddenSingle, HODOKU, 'https://hodoku.sourceforge.net/en/tech_singles.php#h1', 'Hidden Single definition and examples.'),
  source(TECHNIQUE_IDS.blockElimination, HODOKU, 'https://hodoku.sourceforge.net/en/tech_intersections.php', 'Pointing and claiming intersections.'),
  source(TECHNIQUE_IDS.nakedPair, HODOKU, 'https://hodoku.sourceforge.net/en/tech_naked.php#n2', 'Naked Pair.'),
  source(TECHNIQUE_IDS.hiddenPair, HODOKU, 'https://hodoku.sourceforge.net/en/tech_hidden.php#h2', 'Hidden Pair.'),
  source(TECHNIQUE_IDS.nakedTriple, HODOKU, 'https://hodoku.sourceforge.net/en/tech_naked.php#n3', 'Naked Triple.'),
  source(TECHNIQUE_IDS.hiddenTriple, HODOKU, 'https://hodoku.sourceforge.net/en/tech_hidden.php#h3', 'Hidden Triple.'),
  source(TECHNIQUE_IDS.nakedQuad, HODOKU, 'https://hodoku.sourceforge.net/en/tech_naked.php#n4', 'Naked Quad.'),
  source(TECHNIQUE_IDS.hiddenQuad, HODOKU, 'https://hodoku.sourceforge.net/en/tech_hidden.php#h4', 'Hidden Quad.'),
  source(TECHNIQUE_IDS.xWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishb.php#bf2', 'Basic X-Wing fish.'),
  source(TECHNIQUE_IDS.finnedXWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf2', 'Finned X-Wing.'),
  source(TECHNIQUE_IDS.sashimiXWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf2', 'Sashimi X-Wing distinction.'),
  source(TECHNIQUE_IDS.xyWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_wings.php#xy', 'XY-Wing pivot and pincers.'),
  source(TECHNIQUE_IDS.xyzWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_wings.php#xyz', 'XYZ-Wing.'),
  source(TECHNIQUE_IDS.skyscraper, HODOKU, 'https://hodoku.sourceforge.net/en/tech_sdp.php#sk', 'Skyscraper conjugate strings and roof eliminations.'),
  source(TECHNIQUE_IDS.twoStringKite, HODOKU, 'https://hodoku.sourceforge.net/en/tech_sdp.php#t2sk', 'Two-String Kite row, column, box connection, and endpoint eliminations.'),
  source(TECHNIQUE_IDS.wxyzWing, SUDOKU_WIKI, 'https://www.sudokuwiki.org/WXYZ_Wing', 'Type 1 non-restricted common candidate.'),
  source(TECHNIQUE_IDS.bug, HODOKU, 'https://hodoku.sourceforge.net/en/tech_ur.php#bug1', 'BUG+1 and non-example.'),
  source(TECHNIQUE_IDS.swordfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishb.php#bf3', 'Basic Swordfish.'),
  source(TECHNIQUE_IDS.finnedSwordfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf3', 'Finned Swordfish.'),
  source(TECHNIQUE_IDS.sashimiSwordfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf3', 'Sashimi Swordfish.'),
  source(TECHNIQUE_IDS.jellyfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishb.php#bf4', 'Basic Jellyfish.'),
  source(TECHNIQUE_IDS.finnedJellyfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf4', 'Finned Jellyfish base, cover, fin, and elimination rules.'),
  source(TECHNIQUE_IDS.sashimiJellyfish, HODOKU, 'https://hodoku.sourceforge.net/en/tech_fishfs.php#fbf4', 'Sashimi Jellyfish incomplete core and fin rules.'),
  source(TECHNIQUE_IDS.uniqueRectangle, HODOKU, 'https://hodoku.sourceforge.net/en/tech_ur.php#u1', 'Unique Rectangle types, currently Type 1 implementation.'),
  source(TECHNIQUE_IDS.tridagons, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Tridagons', 'Single-guardian cyclical parity rule and examples.'),
  source(TECHNIQUE_IDS.dynamicStrongChain, HODOKU, 'https://hodoku.sourceforge.net/en/tech_last.php#fc', 'Dynamic forcing chains/nets and contradictions.'),
  source(TECHNIQUE_IDS.wWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_wings.php#w', 'W-Wing linked bivalue cells.'),
  source(TECHNIQUE_IDS.xyChain, HODOKU, 'https://hodoku.sourceforge.net/en/tech_chains.php#xyc', 'XY-Chain endpoint rule.'),
  source(TECHNIQUE_IDS.hiddenUniqueRectangle, HODOKU, 'https://hodoku.sourceforge.net/en/tech_ur.php#hr', 'Hidden Rectangle.'),
  source(TECHNIQUE_IDS.simpleColoring, HODOKU, 'https://hodoku.sourceforge.net/en/tech_col.php#sc', 'Simple Coloring Color Trap and Color Wrap rules.'),
  source(TECHNIQUE_IDS.groupedChain, HODOKU, 'https://hodoku.sourceforge.net/en/tech_chains.php#gnl', 'Grouped Nice Loops and AICs.'),
  source(TECHNIQUE_IDS.emptyRectangle, HODOKU, 'https://hodoku.sourceforge.net/en/tech_sdp.php#er', 'Empty Rectangle.'),
  source(TECHNIQUE_IDS.bidirectionalRectangle, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Extended_Unique_Rectangles', 'Related rectangle patterns; exact Android label requires definition review.', 'pending-review'),
  source(TECHNIQUE_IDS.cellForcingChain, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Cell_Forcing_Chains', 'Cell forcing branches.'),
  source(TECHNIQUE_IDS.unitForcingChain, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Unit_Forcing_Chains', 'Unit forcing branches.'),
  source(TECHNIQUE_IDS.contradictionForcingChain, HODOKU, 'https://hodoku.sourceforge.net/en/tech_chains.php', 'Contradiction and verity chain rules.'),
  source(TECHNIQUE_IDS.multiColoring, HODOKU, 'https://hodoku.sourceforge.net/en/tech_col.php#mc', 'Multi Colors.'),
  source(TECHNIQUE_IDS.juniorExocet, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Exocet', 'Junior Exocet pattern rules and conservative Rule 1 only.'),
  source(TECHNIQUE_IDS.fireworks, SUDOKU_WIKI, 'https://www.sudokuwiki.org/Fireworks', 'Triple and quadruple Fireworks.'),
  source(TECHNIQUE_IDS.sueDeCoq, HODOKU, 'https://hodoku.sourceforge.net/en/tech_misc.php#sdc', 'Sue de Coq.'),
  source(TECHNIQUE_IDS.skLoop, SUDOKU_WIKI, 'https://www.sudokuwiki.org/SK_Loops', 'SK Loop pattern and exemplars.'),
  source(TECHNIQUE_IDS.almostLockedSet, HODOKU, 'https://hodoku.sourceforge.net/en/tech_als.php#axz', 'ALS-XZ, RCCs, overlap rules.'),
  source(TECHNIQUE_IDS.alsXyWing, HODOKU, 'https://hodoku.sourceforge.net/en/tech_als.php#axy', 'Three-ALS XY-Wing, distinct adjacent RCCs, and endpoint common-candidate eliminations.'),
]

export class TechniqueSourceRegistry {
  private readonly byId = new Map(SOURCES.map((item) => [item.techniqueId, item]))

  public getAll(): readonly TechniqueSource[] {
    return SOURCES
  }

  public get(techniqueId: TechniqueId): TechniqueSource {
    const item = this.byId.get(techniqueId)
    if (item === undefined) throw new Error(`Missing public source for ${techniqueId}`)
    return item
  }

  public isVerified(techniqueId: TechniqueId): boolean {
    return this.get(techniqueId).status === 'verified'
  }
}

function source(
  techniqueId: TechniqueId,
  title: string,
  url: string,
  scope: string,
  status: TechniqueSourceStatus = 'verified',
): TechniqueSource {
  return { techniqueId, title, url, scope, status }
}
