/* eslint-disable no-magic-numbers */
import type { TechniqueId } from '@sudokufun/core/logic'

export type LessonCellRole = 'premise' | 'support' | 'group-a' | 'group-b' | 'result'
export type LessonLinkKind = 'strong' | 'weak' | 'implication'

export interface LessonExampleCell {
  readonly cellIndex: number
  readonly candidates: readonly number[]
  readonly value?: number
  readonly role: LessonCellRole
  readonly emphasizedCandidates?: readonly number[]
  readonly eliminatedCandidates?: readonly number[]
  readonly label?: string
}

export interface LessonExampleLink {
  readonly fromCell: number
  readonly toCell: number
  readonly kind: LessonLinkKind
  readonly digit?: number
}

export interface LessonVisualExample {
  readonly title: string
  readonly caption: string
  readonly conclusion: string
  readonly cells: readonly LessonExampleCell[]
  readonly links: readonly LessonExampleLink[]
}

const cell = (
  row: number,
  column: number,
  candidates: readonly number[],
  role: LessonCellRole = 'premise',
  emphasizedCandidates: readonly number[] = candidates,
  eliminatedCandidates: readonly number[] = [],
  label?: string,
): LessonExampleCell => ({
  cellIndex: (row - 1) * 9 + column - 1,
  candidates,
  role,
  emphasizedCandidates,
  eliminatedCandidates,
  label,
})

const placed = (
  row: number,
  column: number,
  value: number,
  label?: string,
): LessonExampleCell => ({
  cellIndex: (row - 1) * 9 + column - 1,
  candidates: [],
  value,
  role: 'result',
  label,
})

const link = (
  fromRow: number,
  fromColumn: number,
  toRow: number,
  toColumn: number,
  kind: LessonLinkKind,
  digit?: number,
): LessonExampleLink => ({
  fromCell: (fromRow - 1) * 9 + fromColumn - 1,
  toCell: (toRow - 1) * 9 + toColumn - 1,
  kind,
  digit,
})

const diagram = (
  title: string,
  caption: string,
  conclusion: string,
  cells: readonly LessonExampleCell[],
  links: readonly LessonExampleLink[] = [],
): LessonVisualExample => ({ title, caption, conclusion, cells, links })

const fish = (
  title: string,
  digit: number,
  rows: readonly number[],
  columns: readonly number[],
  target: readonly [number, number],
): LessonVisualExample => {
  const patternCells = rows.flatMap((row) => columns.map((column) =>
    cell(row, column, [digit, ((row + column) % 9) + 1], 'premise', [digit]),
  ))
  const links = rows.flatMap((row) => columns.slice(1).map((column) =>
    link(row, columns[0], row, column, 'strong', digit),
  ))
  return diagram(
    title,
    `Candidate ${digit} is confined to ${columns.length} cover columns across the highlighted base rows.`,
    `Remove ${digit} from the coral result cell because the fish occupies that cover column.`,
    [...patternCells, cell(target[0], target[1], [digit, 9], 'result', [], [digit])],
    links,
  )
}

const chain = (
  title: string,
  nodes: readonly (readonly [number, number, readonly number[]])[],
  target: readonly [number, number, number],
  caption: string,
): LessonVisualExample => diagram(
  title,
  caption,
  `Both chain endpoints see the result cell, so candidate ${target[2]} is removed there.`,
  [
    ...nodes.map(([row, column, candidates], index) =>
      cell(row, column, candidates, index % 2 === 0 ? 'group-a' : 'group-b'),
    ),
    cell(target[0], target[1], [target[2], 9], 'result', [], [target[2]]),
  ],
  nodes.slice(1).map((node, index) =>
    link(nodes[index][0], nodes[index][1], node[0], node[1], index % 2 === 0 ? 'strong' : 'weak'),
  ),
)

const EXAMPLES: Readonly<Record<TechniqueId, LessonVisualExample>> = {
  'naked-single': diagram(
    'One candidate remains',
    'Row, column, and box exclusions leave only 6 in R4C7.',
    'Place 6 in R4C7.',
    [cell(4, 7, [6], 'result', [6]), placed(4, 2, 8), placed(1, 7, 2), placed(5, 8, 4)],
  ),
  'hidden-single': diagram(
    'Only place for 8 in row 2',
    'The green cells are the open cells in row 2. Only R2C5 still contains candidate 8.',
    'Place 8 in R2C5 even though that cell has other candidates.',
    [cell(2, 2, [1, 3]), cell(2, 4, [2, 6]), cell(2, 5, [2, 8], 'result', [8]), cell(2, 8, [3, 6])],
  ),
  'block-elimination': diagram(
    'Box 1 points along row 2',
    'Every 4 in box 1 lies in row 2, so box 1 must supply row 2 with its 4.',
    'Remove 4 from R2C6 outside the box.',
    [cell(2, 1, [2, 4], 'premise', [4]), cell(2, 3, [4, 7], 'premise', [4]), cell(2, 6, [4, 8], 'result', [], [4])],
    [link(2, 1, 2, 3, 'strong', 4)],
  ),
  'naked-pair': diagram(
    'Naked pair {2,7}',
    'R5C2 and R5C8 contain exactly the same two candidates.',
    'The pair owns 2 and 7 in row 5, so both leave R5C5.',
    [cell(5, 2, [2, 7]), cell(5, 8, [2, 7]), cell(5, 5, [2, 5, 7], 'result', [], [2, 7])],
  ),
  'hidden-pair': diagram(
    'Hidden pair {3,9}',
    'Digits 3 and 9 occur only in R5C2 and R5C8 within row 5.',
    'Keep {3,9} in those cells and remove the gray extra candidates.',
    [cell(5, 2, [1, 3, 9], 'result', [3, 9], [1]), cell(5, 8, [3, 6, 9], 'result', [3, 9], [6]), cell(5, 5, [1, 2, 6], 'support', [])],
  ),
  'naked-triple': diagram(
    'Naked triple {1,4,7}',
    'Three cells in row 6 contain only 1, 4, and 7 between them.',
    'Remove all three triple digits from R6C8.',
    [cell(6, 1, [1, 4]), cell(6, 4, [1, 7]), cell(6, 6, [4, 7]), cell(6, 8, [1, 4, 7, 9], 'result', [], [1, 4, 7])],
  ),
  'hidden-triple': diagram(
    'Hidden triple {2,5,8}',
    'Only three cells in box 5 can hold 2, 5, or 8.',
    'Remove the unrelated candidates from the three highlighted cells.',
    [cell(4, 4, [2, 3, 5], 'result', [2, 5], [3]), cell(5, 5, [1, 5, 8], 'result', [5, 8], [1]), cell(6, 6, [2, 7, 8], 'result', [2, 8], [7])],
  ),
  'naked-quad': diagram(
    'Naked quad {1,3,6,9}',
    'Four cells in column 4 contain only four digits in total.',
    'Those four digits leave every other cell in column 4.',
    [cell(1, 4, [1, 3]), cell(3, 4, [3, 6]), cell(6, 4, [1, 9]), cell(8, 4, [6, 9]), cell(5, 4, [1, 3, 6, 7, 9], 'result', [], [1, 3, 6, 9])],
  ),
  'hidden-quad': diagram(
    'Hidden quad {2,4,7,8}',
    'These four digits appear nowhere else in row 3.',
    'Strip the unrelated candidates from the four quad cells.',
    [cell(3, 1, [1, 2, 4], 'result', [2, 4], [1]), cell(3, 3, [2, 6, 7], 'result', [2, 7], [6]), cell(3, 6, [4, 5, 8], 'result', [4, 8], [5]), cell(3, 9, [3, 7, 8], 'result', [7, 8], [3])],
  ),
  'x-wing': fish('X-Wing on 5', 5, [2, 7], [2, 8], [5, 2]),
  'finned-x-wing': diagram(
    'Finned X-Wing on 5',
    'The four blue corners form the fish; the extra green 5 is a fin confined to box 1.',
    'Only cover-column candidates that see the fin can be removed.',
    [cell(2, 2, [2, 5], 'group-a', [5]), cell(2, 8, [5, 7], 'group-a', [5]), cell(7, 2, [1, 5], 'group-b', [5]), cell(7, 8, [5, 9], 'group-b', [5]), cell(2, 3, [4, 5], 'support', [5], [], 'fin'), cell(1, 2, [5, 8], 'result', [], [5])],
    [link(2, 2, 2, 8, 'strong', 5), link(7, 2, 7, 8, 'strong', 5)],
  ),
  'sashimi-x-wing': diagram(
    'Sashimi X-Wing on 5',
    'One core corner is absent. The boxed fin and remaining corners still preserve the fish implication.',
    'R1C2 sees the fin and lies in the missing cover corner, so 5 is removed.',
    [cell(2, 8, [5, 7], 'group-a', [5]), cell(7, 2, [1, 5], 'group-b', [5]), cell(7, 8, [5, 9], 'group-b', [5]), cell(2, 3, [4, 5], 'support', [5], [], 'fin'), cell(1, 2, [5, 8], 'result', [], [5])],
    [link(7, 2, 7, 8, 'strong', 5), link(2, 3, 2, 8, 'weak', 5)],
  ),
  'xy-wing': diagram(
    'XY-Wing {2,7,9}',
    'The pivot sees both wings. Whichever pivot digit is true, one wing must contain 9.',
    'R6C6 sees both wings and cannot contain 9.',
    [cell(4, 4, [2, 7], 'support', [2, 7], [], 'pivot'), cell(4, 7, [2, 9], 'group-a'), cell(7, 4, [7, 9], 'group-b'), cell(6, 6, [5, 9], 'result', [], [9])],
    [link(4, 4, 4, 7, 'strong', 2), link(4, 4, 7, 4, 'strong', 7)],
  ),
  'xyz-wing': diagram(
    'XYZ-Wing {2,7,9}',
    'The pivot contains all three digits and each wing shares 9 with it.',
    'A cell seeing pivot and both wings cannot contain 9.',
    [cell(5, 5, [2, 7, 9], 'support', [9], [], 'pivot'), cell(5, 6, [2, 9], 'group-a'), cell(6, 5, [7, 9], 'group-b'), cell(6, 6, [4, 9], 'result', [], [9])],
    [link(5, 5, 5, 6, 'strong', 2), link(5, 5, 6, 5, 'strong', 7)],
  ),
  skyscraper: diagram(
    'Skyscraper on 1',
    'Rows 1 and 3 each contain a strong link on 1. Their left endpoints align in column 1.',
    'One roof must contain 1, so remove 1 from the cell that sees both roofs.',
    [cell(1, 1, [1, 2], 'support', [1]), cell(1, 4, [1, 5], 'group-a', [1], [], 'roof'), cell(3, 1, [1, 6], 'support', [1]), cell(3, 6, [1, 7], 'group-b', [1], [], 'roof'), cell(2, 4, [1, 8], 'result', [], [1])],
    [link(1, 1, 1, 4, 'strong', 1), link(3, 1, 3, 6, 'strong', 1)],
  ),
  'two-string-kite': diagram(
    'Two-String Kite on 5',
    'A row string and column string connect through two endpoints in box 1.',
    'One opposite endpoint must contain 5, so their common peer loses 5.',
    [cell(1, 1, [2, 5], 'support', [5]), cell(1, 6, [5, 7], 'group-a', [5]), cell(2, 2, [4, 5], 'support', [5]), cell(4, 2, [5, 8], 'group-b', [5]), cell(4, 6, [5, 9], 'result', [], [5])],
    [link(1, 1, 1, 6, 'strong', 5), link(2, 2, 4, 2, 'strong', 5), link(1, 1, 2, 2, 'weak', 5)],
  ),
  'wxyz-wing': diagram(
    'WXYZ-Wing on 8',
    'Four cells contain four digits. Candidate 8 is the non-restricted candidate visible in every branch.',
    'Remove 8 from the cell that sees every possible 8 in the pattern.',
    [cell(4, 4, [1, 2, 8], 'group-a', [8]), cell(4, 6, [1, 3, 8], 'group-b', [8]), cell(6, 4, [2, 4, 8], 'group-a', [8]), cell(6, 6, [3, 4, 8], 'group-b', [8]), cell(5, 5, [5, 8], 'result', [], [8])],
  ),
  'bivalue-universal-grave': diagram(
    'BUG+1 pivot',
    'Every other unsolved cell is bivalue. Candidate 8 is the pivot digit occurring an odd number of times in its houses.',
    'Place 8 in the only trivalue cell to avoid the two-solution BUG pattern.',
    [cell(4, 4, [2, 5]), cell(4, 6, [2, 8]), cell(6, 4, [5, 8]), cell(6, 6, [2, 5]), placed(5, 5, 8, 'BUG+1')],
  ),
  swordfish: fish('Swordfish on 6', 6, [1, 5, 9], [2, 5, 8], [4, 5]),
  'finned-swordfish': diagram(
    'Finned Swordfish on 6',
    'Three base rows use three cover columns; the extra 6 is confined to the upper-left box.',
    'Remove 6 only where the affected cover column intersects the fin box.',
    [cell(1, 2, [3, 6], 'group-a', [6]), cell(1, 5, [4, 6], 'group-a', [6]), cell(5, 2, [6, 7], 'group-b', [6]), cell(5, 8, [1, 6], 'group-b', [6]), cell(9, 5, [2, 6], 'premise', [6]), cell(9, 8, [6, 9], 'premise', [6]), cell(1, 3, [5, 6], 'support', [6], [], 'fin'), cell(2, 2, [6, 8], 'result', [], [6])],
  ),
  'sashimi-swordfish': diagram(
    'Sashimi Swordfish on 6',
    'A core candidate is missing, but the fin group completes the three-line implication.',
    'The cover candidate in the fin box is eliminated.',
    [cell(1, 5, [4, 6], 'group-a', [6]), cell(5, 2, [6, 7], 'group-b', [6]), cell(5, 8, [1, 6], 'group-b', [6]), cell(9, 5, [2, 6], 'premise', [6]), cell(9, 8, [6, 9], 'premise', [6]), cell(1, 3, [5, 6], 'support', [6], [], 'fin'), cell(2, 2, [6, 8], 'result', [], [6])],
  ),
  jellyfish: fish('Jellyfish on 4', 4, [1, 3, 6, 9], [1, 3, 6, 9], [5, 3]),
  'finned-jellyfish': diagram(
    'Finned Jellyfish on 9',
    'Four base rows use four cover columns; the extra 9 is a fin confined to box 3.',
    'Remove 9 where an affected cover column intersects the fin box.',
    [cell(1, 1, [2, 9], 'group-a', [9]), cell(1, 3, [4, 9], 'group-a', [9]), cell(3, 3, [5, 9], 'group-b', [9]), cell(3, 6, [6, 9], 'group-b', [9]), cell(6, 6, [1, 9], 'premise', [9]), cell(6, 8, [7, 9], 'premise', [9]), cell(9, 1, [3, 9], 'premise', [9]), cell(9, 8, [8, 9], 'premise', [9]), cell(1, 9, [5, 9], 'support', [9], [], 'fin'), cell(2, 8, [2, 9], 'result', [], [9])],
  ),
  'sashimi-jellyfish': diagram(
    'Sashimi Jellyfish on 9',
    'One base has a single core candidate. The boxed fin completes the four-line implication.',
    'The cover candidate that sees every fin loses 9.',
    [cell(1, 3, [4, 9], 'group-a', [9]), cell(3, 3, [5, 9], 'group-b', [9]), cell(3, 6, [6, 9], 'group-b', [9]), cell(6, 6, [1, 9], 'premise', [9]), cell(6, 8, [7, 9], 'premise', [9]), cell(9, 1, [3, 9], 'premise', [9]), cell(9, 8, [8, 9], 'premise', [9]), cell(1, 9, [5, 9], 'support', [9], [], 'fin'), cell(2, 8, [2, 9], 'result', [], [9])],
  ),
  'unique-rectangle': diagram(
    'Unique Rectangle Type 1',
    'Three corners contain only {2,8}; the fourth corner has extra candidate 5.',
    'Remove the deadly pair from the roof so 5 must break the rectangle.',
    [cell(2, 2, [2, 8]), cell(2, 7, [2, 8]), cell(6, 2, [2, 8]), cell(6, 7, [2, 5, 8], 'result', [5], [2, 8], 'roof')],
    [link(2, 2, 2, 7, 'weak'), link(2, 7, 6, 7, 'weak'), link(6, 7, 6, 2, 'weak'), link(6, 2, 2, 2, 'weak')],
  ),
  tridagons: diagram(
    'Single-guardian Tridagon',
    'The four boxes contain a 3-to-1 cyclical parity pattern on {1,2,3}. R4C4 is the only guardian.',
    'Remove {1,2,3} from the guardian, leaving candidate 4.',
    [cell(1, 1, [1, 2, 3]), cell(2, 2, [1, 2, 3]), cell(3, 3, [1, 2, 3]), cell(1, 4, [1, 2, 3]), cell(2, 5, [1, 2, 3]), cell(3, 6, [1, 2, 3]), cell(4, 1, [1, 2, 3]), cell(5, 2, [1, 2, 3]), cell(6, 3, [1, 2, 3]), cell(4, 4, [1, 2, 3, 4], 'result', [4], [1, 2, 3], 'guardian'), cell(5, 6, [1, 2, 3]), cell(6, 5, [1, 2, 3])],
  ),
  'dynamic-strong-chain': chain('Dynamic Strong Chain', [[2, 2, [2, 7]], [2, 7, [7, 9]], [7, 7, [3, 9]], [7, 2, [2, 3]]], [5, 2, 2], 'Both truth states of the starting candidate propagate through ordinary deductions to the same conclusion.'),
  'w-wing': diagram(
    'W-Wing on {2,8}',
    'The two bivalue wings are joined by the strong 2-link in column 5.',
    'One wing must contain 8, so their common peer loses 8.',
    [cell(2, 2, [2, 8], 'group-a'), cell(2, 5, [2, 6], 'support', [2]), cell(7, 5, [2, 7], 'support', [2]), cell(7, 8, [2, 8], 'group-b'), cell(5, 5, [5, 8], 'result', [], [8])],
    [link(2, 2, 2, 5, 'weak', 2), link(2, 5, 7, 5, 'strong', 2), link(7, 5, 7, 8, 'weak', 2)],
  ),
  'xy-chain': chain('XY-Chain ending on 3', [[7, 4, [3, 9]], [5, 4, [8, 9]], [5, 6, [2, 8]], [2, 6, [2, 3]]], [7, 6, 3], 'Alternating bivalue cells force candidate 3 at one endpoint.'),
  'hidden-unique-rectangle': diagram(
    'Hidden Unique Rectangle',
    'The green 5-links in the roof row and column prevent the deadly {5,9} cycle.',
    'Remove 9 from the opposite roof corner.',
    [cell(2, 2, [5, 9]), cell(2, 7, [2, 5, 9], 'group-a', [5]), cell(7, 2, [3, 5, 9], 'group-b', [5]), cell(7, 7, [4, 5, 9], 'result', [5], [9])],
    [link(2, 7, 7, 7, 'strong', 5), link(7, 2, 7, 7, 'strong', 5)],
  ),
  'simple-coloring': diagram(
    'Simple Coloring trap on 3',
    'Conjugate links alternate two colors through one connected component.',
    'The result cell sees both colors, so it cannot contain 3.',
    [cell(1, 1, [2, 3], 'group-a', [3]), cell(1, 4, [3, 5], 'group-b', [3]), cell(4, 4, [3, 7], 'group-a', [3]), cell(4, 2, [3, 8], 'group-b', [3]), cell(2, 2, [3, 9], 'result', [], [3])],
    [link(1, 1, 1, 4, 'strong', 3), link(1, 4, 4, 4, 'strong', 3), link(4, 4, 4, 2, 'strong', 3)],
  ),
  'grouped-chain': diagram(
    'Grouped AIC on 1',
    'Each pair of same-colored cells acts as one group node in an alternating inference chain.',
    'The chain endpoints force candidate 1 away from their common peer.',
    [cell(1, 1, [1, 2], 'group-a', [1]), cell(1, 2, [1, 3], 'group-a', [1], [], 'group'), cell(1, 9, [1, 4], 'group-b', [1]), cell(3, 9, [1, 5], 'group-b', [1]), cell(7, 3, [1, 6], 'group-a', [1]), cell(7, 7, [1, 8], 'group-b', [1]), cell(4, 7, [1, 9], 'result', [], [1])],
    [link(1, 1, 1, 9, 'strong', 1), link(1, 9, 3, 9, 'weak', 1), link(3, 9, 7, 7, 'strong', 1)],
  ),
  'empty-rectangle': diagram(
    'Empty Rectangle on 9',
    'Inside box 5, candidate 9 lies only on row 4 or column 6. The outside pair in column 2 is conjugate.',
    'The far end of the conjugate pair sees R8C6, so 9 is removed there.',
    [cell(4, 5, [2, 9], 'premise', [9]), cell(4, 6, [3, 9], 'premise', [9]), cell(6, 6, [4, 9], 'premise', [9]), cell(4, 2, [5, 9], 'group-a', [9]), cell(8, 2, [6, 9], 'group-b', [9]), cell(8, 6, [7, 9], 'result', [], [9])],
    [link(4, 2, 8, 2, 'strong', 9), link(8, 2, 8, 6, 'weak', 9)],
  ),
  'bidirectional-rectangle': diagram(
    'Rectangle implication map',
    'This curriculum label is source-gated. The diagram shows only the two directional implication paths, not an executable elimination rule.',
    'Use the source definition supplied by the curriculum before drawing a candidate conclusion.',
    [cell(2, 2, [2, 8], 'group-a'), cell(2, 7, [2, 8], 'group-b'), cell(7, 2, [2, 8], 'group-b'), cell(7, 7, [2, 8], 'result')],
    [link(2, 2, 2, 7, 'implication'), link(2, 7, 7, 7, 'implication'), link(2, 2, 7, 2, 'implication'), link(7, 2, 7, 7, 'implication')],
  ),
  'cell-forcing-chain': chain('Cell Forcing Chain', [[3, 4, [2, 5, 8]], [3, 7, [2, 9]], [6, 7, [5, 9]], [8, 4, [5, 7]]], [8, 4, 7], 'Branches start from every candidate in R3C4; each branch removes 7 from the result cell.'),
  'unit-forcing-chain': chain('Unit Forcing Chain', [[2, 2, [5, 8]], [2, 5, [2, 5]], [5, 5, [2, 9]], [6, 1, [4, 9]]], [6, 1, 9], 'Branches start from every possible location of 5 in the highlighted house and converge on 9.'),
  'contradiction-forcing-chain': chain('Contradiction Forcing Chain', [[2, 8, [4, 6]], [5, 8, [2, 6]], [5, 3, [2, 7]], [8, 3, [3, 7]]], [2, 8, 4], 'Assuming 4 at the first node eventually leaves a house without candidate 7.'),
  'multi-coloring': diagram(
    'Two coloring clusters on 1',
    'Blue and green are opposite truths within each conjugate cluster. A weak link joins the two clusters.',
    'The result cell sees both opposite colors and cannot contain 1.',
    [cell(1, 1, [1, 2], 'group-a', [1]), cell(2, 1, [1, 3], 'group-b', [1]), cell(1, 3, [1, 4], 'group-a', [1]), cell(3, 3, [1, 5], 'group-b', [1]), cell(1, 5, [1, 7], 'support', [1]), cell(3, 2, [1, 6], 'result', [], [1])],
    [link(1, 1, 2, 1, 'strong', 1), link(1, 3, 3, 3, 'strong', 1), link(1, 1, 1, 3, 'weak', 1)],
  ),
  'junior-exocet': diagram(
    'Junior Exocet Rule 1',
    'The two base cells contain {1,2,3}. Cover-line and companion constraints project those digits into both targets.',
    'Remove non-base digits 4 and 5 from the target cells.',
    [cell(1, 1, [1, 2, 3], 'group-a', [1, 2, 3], [], 'base'), cell(1, 2, [1, 2, 3], 'group-a', [1, 2, 3], [], 'base'), cell(2, 4, [1, 2, 3, 4], 'result', [1, 2, 3], [4], 'target'), cell(3, 7, [1, 2, 3, 5], 'result', [1, 2, 3], [5], 'target'), cell(3, 4, [6], 'support', [], [], 'companion'), cell(2, 7, [7], 'support', [], [], 'companion')],
    [link(1, 1, 2, 4, 'implication'), link(1, 2, 3, 7, 'implication')],
  ),
  fireworks: diagram(
    'Triple Fireworks {1,2,3}',
    'For each digit, the intersection and its two outside-box wings contain at least one occurrence.',
    'The three cells form a locked set, so remove their extra candidates 5 and 6.',
    [cell(1, 1, [1, 2, 3], 'support', [1, 2, 3], [], 'origin'), cell(1, 9, [1, 2, 3, 5], 'result', [1, 2, 3], [5], 'wing'), cell(9, 1, [1, 2, 3, 6], 'result', [1, 2, 3], [6], 'wing')],
    [link(1, 1, 1, 9, 'implication'), link(1, 1, 9, 1, 'implication')],
  ),
  'sue-de-coq': diagram(
    'Basic Sue de Coq',
    'The row-box intersection {2,4,5,6,7} is partitioned by disjoint row and box supports.',
    'Support digits are locked into their sectors and leave the coral cells.',
    [cell(7, 1, [2, 4]), cell(7, 2, [4, 5]), cell(7, 3, [6, 7]), cell(7, 7, [5, 6], 'group-a', [5, 6], [], 'row set'), cell(9, 1, [2, 7], 'group-b', [2, 7], [], 'box set'), cell(7, 8, [1, 5], 'result', [], [5]), cell(9, 2, [1, 2], 'result', [], [2])],
  ),
  'sk-loop': diagram(
    'Classic Type 2 SK Loop',
    'Eight two-cell arms form disjoint restricted-common links around four boxes.',
    'Each link pair is locked into its arm, removing those digits from aligned non-loop cells.',
    [cell(2, 1, [2, 7], 'group-a'), cell(2, 3, [3, 8], 'group-a'), cell(2, 7, [3, 8], 'group-b'), cell(2, 9, [1, 6], 'group-b'), cell(8, 7, [4, 5], 'group-a'), cell(8, 9, [2, 7], 'group-a'), cell(8, 1, [1, 6], 'group-b'), cell(8, 3, [4, 8], 'group-b'), cell(2, 5, [3, 8, 9], 'result', [], [3, 8])],
    [link(2, 1, 2, 3, 'strong'), link(2, 7, 2, 9, 'strong'), link(8, 7, 8, 9, 'strong'), link(8, 1, 8, 3, 'strong')],
  ),
  'almost-locked-set': diagram(
    'Singly linked ALS-XZ',
    'ALS A and B share restricted candidate 6. Candidate 7 is common to both sets.',
    'Any cell seeing every 7 in both ALS groups loses candidate 7.',
    [cell(1, 6, [7, 9], 'group-a', [7], [], 'ALS A'), cell(1, 7, [6, 9], 'group-a', [6]), cell(3, 2, [7, 8], 'group-b', [7], [], 'ALS B'), cell(3, 8, [6, 8], 'group-b', [6]), cell(3, 9, [8, 9], 'group-b'), cell(3, 6, [2, 7], 'result', [], [7])],
    [link(1, 7, 3, 8, 'strong', 6)],
  ),
  'als-xy-wing': diagram(
    'ALS-XY-Wing',
    'Endpoint ALS A links to central ALS C on 1; C links to endpoint ALS B on 2.',
    'Candidate 3 is locked into one endpoint ALS, so their common peer loses 3.',
    [cell(1, 1, [1, 3], 'group-a', [1, 3], [], 'A'), cell(1, 4, [1, 2], 'support', [1, 2], [], 'C'), cell(4, 4, [2, 3], 'group-b', [2, 3], [], 'B'), cell(4, 1, [3, 7], 'result', [], [3])],
    [link(1, 1, 1, 4, 'weak', 1), link(1, 4, 4, 4, 'weak', 2)],
  ),
}

export class LessonExampleRegistry {
  public get(techniqueId: TechniqueId): LessonVisualExample {
    return EXAMPLES[techniqueId]
  }

  public getAll(): Readonly<Record<TechniqueId, LessonVisualExample>> {
    return EXAMPLES
  }
}
