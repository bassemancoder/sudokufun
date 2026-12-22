import {
  TechniqueRegistry,
  type LessonSection,
  type TechniqueDefinition,
  type TechniqueId,
} from '@sudokufun/core/logic'
import {
  LessonExampleRegistry,
  type LessonVisualExample,
} from './LessonExampleRegistry'

export interface LessonContent {
  readonly technique: TechniqueDefinition
  readonly summary: string
  readonly rule: string
  readonly example: string
  readonly visual: LessonVisualExample
}

const CONTENT: Readonly<Record<TechniqueId, readonly [string, string, string]>> = {
  'naked-single': ['A cell has only one legal candidate.', 'Place the sole candidate after row, column, and box exclusions.', 'If R4C7 contains only {6}, R4C7 is 6.'],
  'hidden-single': ['A digit has only one possible cell in a house.', 'Scan one row, column, or box for the only remaining position of a digit.', 'If 8 appears as a candidate only in R2C5 within row 2, place 8 there.'],
  'block-elimination': ['A box and line restrict one another.', 'When every candidate for a digit in one house lies in its intersection with another house, remove that digit from the rest of the other house.', 'If every 4 in box 1 lies on row 2, remove 4 from row 2 outside box 1.'],
  'naked-pair': ['Two cells contain the same two candidates.', 'Those two digits occupy the pair, so remove them from other cells in the house.', 'Two cells showing {2,7} remove 2 and 7 from their row peers.'],
  'hidden-pair': ['Two digits occur in only the same two cells.', 'Keep those digits in the two cells and remove all other candidates from them.', 'If 3 and 9 occur only in R5C2 and R5C8, reduce both cells to {3,9}.'],
  'naked-triple': ['Three cells contain only three digits between them.', 'The three digits are locked into those cells and leave every other cell in the house.', 'Cells {1,4}, {1,7}, and {4,7} remove 1, 4, and 7 from their peers.'],
  'hidden-triple': ['Three digits are limited to three cells.', 'Remove all candidates except those three digits from the three cells.', 'If 2, 5, and 8 occur only in three box cells, retain only {2,5,8} there.'],
  'naked-quad': ['Four cells contain only four digits between them.', 'Lock the four digits into the four cells and remove them elsewhere in the house.', 'Four cells whose union is {1,3,6,9} remove those digits from their peers.'],
  'hidden-quad': ['Four digits are limited to four cells.', 'Remove every other candidate from the four cells.', 'If 2, 4, 7, and 8 occur only in four row cells, those cells contain only those digits.'],
  'x-wing': ['A digit forms a rectangle across two rows or columns.', 'When two base lines place the digit in the same two cover lines, remove it from other cells in those cover lines.', 'Two rows with 5 only in columns 2 and 8 remove 5 elsewhere in columns 2 and 8.'],
  'finned-x-wing': ['An X-Wing has extra candidates confined to one box.', 'The fin restricts eliminations to the cover line cells inside the fin box.', 'A row-based X-Wing with one boxed fin removes the digit where its cover column crosses that box.'],
  'sashimi-x-wing': ['A finned X-Wing is missing one core corner.', 'The remaining core candidates and boxed fin still force eliminations inside the fin box.', 'One base row supplies a single core corner while the fin completes the pattern.'],
  'xy-wing': ['A bivalue pivot links two bivalue wings.', 'For pivot {X,Y}, wings {X,Z} and {Y,Z} force Z in one wing; remove Z from cells seeing both wings.', 'Pivot {2,7}, wings {2,9} and {7,9} eliminate 9 from their common peers.'],
  'xyz-wing': ['A trivalue pivot links two bivalue wings.', 'Pivot {X,Y,Z} with wings {X,Z} and {Y,Z} forces Z among the three cells.', 'Any cell seeing pivot and both wings cannot contain Z.'],
  skyscraper: ['Two conjugate strings share one base line.', 'When two rows or columns each have two candidates and one endpoint pair aligns, one of the two opposite roofs must be true.', 'Remove the digit from every cell that sees both roofs.'],
  'two-string-kite': ['A conjugate row and column connect through one box.', 'When one endpoint from each string shares a box, one of the two opposite endpoints must be true.', 'Remove the digit from cells that see both opposite endpoints.'],
  'wxyz-wing': ['Four cells contain four digits with one non-restricted candidate.', 'Restricted candidates confine the non-restricted digit to the pattern.', 'Remove the non-restricted digit from cells seeing every occurrence inside the four-cell set.'],
  'bivalue-universal-grave': ['Every unsolved cell is bivalue except one BUG+1 pivot.', 'The extra pivot candidate must be true to avoid a two-solution deadly pattern.', 'If the pivot has {2,5,8} and 8 is the extra odd candidate in all three houses, place 8.'],
  swordfish: ['A digit forms a size-three fish.', 'Three base lines restrict the digit to three cover lines.', 'Remove the digit from other cells in the three cover lines.'],
  'finned-swordfish': ['A Swordfish has extra candidates confined to one box.', 'Use the fin box to restrict eliminations along the affected cover lines.', 'Only cover cells inside the fin box are eliminated.'],
  'sashimi-swordfish': ['A finned Swordfish has a missing core candidate.', 'The remaining core and boxed fins still produce local cover-line eliminations.', 'A sparse base line is completed logically by the fin group.'],
  jellyfish: ['A digit forms a size-four fish.', 'Four base lines restrict the digit to four cover lines.', 'Remove the digit from every non-base cell in those cover lines.'],
  'finned-jellyfish': ['A Jellyfish has extra candidates confined to one box.', 'Only cover candidates that see every fin can be removed.', 'A four-line fish with boxed fins removes the digit where an affected cover intersects the fin box.'],
  'sashimi-jellyfish': ['A finned Jellyfish has an incomplete core.', 'The sparse core and boxed fins preserve local eliminations inside the fin box.', 'A base line with one core candidate is completed logically by the fin group.'],
  'unique-rectangle': ['Four cells threaten a two-solution rectangle.', 'Use extra roof candidates to prevent the deadly pair from occupying all four corners.', 'In Type 1, remove the deadly pair from the only roof cell containing extras.'],
  tridagons: ['Three digits repeat around an aligned multi-box pattern.', 'A guardian candidate must break the otherwise impossible repeating structure.', 'Use the repeated three-digit corners to identify guardian eliminations or placements.'],
  'dynamic-strong-chain': ['Assumption branches trigger ordinary deductions dynamically.', 'Follow both states of a candidate through lower techniques; keep any common conclusion or reject a contradictory branch.', 'If both branches remove 6 from R4C2, 6 is impossible there.'],
  'w-wing': ['Two identical bivalue cells are linked by a conjugate digit.', 'The strong link forces the other digit into one wing.', 'Two {2,8} wings linked strongly on 2 eliminate 8 from cells seeing both wings.'],
  'xy-chain': ['A chain of bivalue cells alternates linked candidates.', 'If both endpoints contain the same candidate, that candidate is true at one endpoint.', 'Remove the endpoint digit from cells seeing both ends of the chain.'],
  'hidden-unique-rectangle': ['Strong links reveal a hidden deadly rectangle.', 'Use conjugate placement restrictions to remove the candidate that would complete the rectangle.', 'A strong-link roof prevents the deadly pair from occupying all four corners.'],
  'simple-coloring': ['One conjugate-link component alternates between two colors.', 'Use a Color Trap when an uncolored candidate sees both colors, or a Color Wrap when same-colored candidates see each other.', 'Remove a trapped candidate, or remove every candidate assigned the contradictory wrapped color.'],
  'grouped-chain': ['Strong and weak links may use groups of candidates as nodes.', 'Traverse alternating links where a box-line group acts as one logical candidate.', 'A grouped strong link can extend a chain through several aligned cells.'],
  'empty-rectangle': ['A box candidate pattern occupies one row and one column.', 'Combine the empty-rectangle intersection with an external conjugate link.', 'The link removes the digit where the external line meets the opposite arm.'],
  'bidirectional-rectangle': ['A rectangle supports implications in both directions.', 'Trace paired strong/weak links around the corners and eliminate candidates contradicted by either direction.', 'Both paths around the rectangle agree on the same exclusion.'],
  'cell-forcing-chain': ['Every candidate of one cell is considered as a branch.', 'A conclusion common to all candidate branches must be true.', 'If all values for R3C4 remove 7 from R8C4, eliminate 7 there.'],
  'unit-forcing-chain': ['Every position for one digit in a house is considered.', 'A conclusion common to every possible position is guaranteed.', 'If every possible 5 in a box forces R6C1=9, place 9.'],
  'contradiction-forcing-chain': ['One state of a candidate leads to contradiction.', 'Record the implication path and accept the opposite state.', 'If assuming R2C8=4 leaves a house without any 7, remove 4 from R2C8.'],
  'multi-coloring': ['Several conjugate-link color clusters interact.', 'Compare clusters for color collisions and shared visibility.', 'If one color conflicts across linked clusters, remove that color or force its opposite.'],
  'junior-exocet': ['Two base cells project candidate digits through target cells.', 'After base, target, companion, cross-line, and cover-line constraints are verified, remove every non-base digit from both targets.', 'If the base digits are {1,2,3}, remove target candidates 4 and 5 that do not belong to that set.'],
  fireworks: ['Three digits interact through row, column, and box spokes.', 'The spoke restrictions force candidate placement among linked firework cells.', 'Use the shared box origin to remove unsupported candidates from the outer cells.'],
  'sue-de-coq': ['Two almost-locked sets intersect a line and box.', 'Partition candidates between intersection, line remainder, and box remainder.', 'Digits confined to the two linked sets are removed from other line and box cells.'],
  'sk-loop': ['Four corner houses form a loop of locked candidate groups.', 'Alternating candidate sets around the loop force eliminations in each side house.', 'Remove loop digits from non-loop cells in the four affected houses.'],
  'almost-locked-set': ['N cells contain N+1 candidates.', 'Restricted common candidates link ALS groups to create eliminations.', 'If two ALS groups share a restricted candidate, another shared digit can be removed from common peers.'],
  'als-xy-wing': ['Three almost locked sets form a short RCC chain.', 'ALS A links to central ALS C through X, ALS C links to ALS B through a different Y, and endpoint digit Z must occur in A or B.', 'Remove Z from cells seeing every Z instance in both endpoint ALS groups.'],
}

export class LessonRegistry {
  private readonly techniques: TechniqueRegistry
  private readonly examples: LessonExampleRegistry

  public constructor(
    techniques = new TechniqueRegistry(),
    examples = new LessonExampleRegistry(),
  ) {
    this.techniques = techniques
    this.examples = examples
  }

  public getAll(): readonly LessonContent[] {
    return this.techniques.getAll().map((technique) => this.get(technique.id))
  }

  public get(id: TechniqueId): LessonContent {
    const technique = this.techniques.get(id)
    const [summary, rule, example] = CONTENT[id]
    return { technique, summary, rule, example, visual: this.examples.get(id) }
  }

  public getBySection(section: LessonSection): readonly LessonContent[] {
    return this.techniques.getBySection(section).map((technique) => this.get(technique.id))
  }
}
