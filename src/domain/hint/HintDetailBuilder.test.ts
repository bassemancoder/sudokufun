import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../constants'
import { SudokuGrid } from '@sudokufun/core/model'
import type { CandidateChange } from '@sudokufun/core/logic'
import { HintDetailBuilder } from './HintDetailBuilder'

describe('HintDetailBuilder', () => {
  it('describes the screenshot WXYZ-Wing candidates and target geometry', () => {
    const candidateSets = new Map<number, readonly number[]>([
      [19, [2, 5]],
      [21, [1, 2]],
      [54, [4, 7]],
      [57, [1, 7]],
      [73, [5, 7]],
    ])
    const priorEliminations: CandidateChange[] = []
    candidateSets.forEach((candidates, cellIndex) => {
      SUDOKU.digits
        .filter((digit) => !candidates.includes(digit))
        .forEach((digit) => priorEliminations.push({ cellIndex, digit }))
    })

    const details = new HintDetailBuilder().build(
      SudokuGrid.empty(),
      {
        premiseCells: [19, 21, 57, 73],
        eliminations: [{ cellIndex: 54, digit: 7 }],
        placement: null,
      },
      priorEliminations,
      'wxyz-wing',
    )

    expect(details.premises.map(({ coordinate, candidates }) =>
      [coordinate, candidates],
    )).toEqual([
      ['r3c2', [2, 5]],
      ['r3c4', [1, 2]],
      ['r7c4', [1, 7]],
      ['r9c2', [5, 7]],
    ])
    expect(details.conclusions).toEqual([{
      cellIndex: 54,
      coordinate: 'r7c1',
      action: 'eliminate',
      digits: [7],
      valueBefore: 0,
      valueAfter: 0,
      candidatesBefore: [4, 7],
      candidatesAfter: [4],
    }])
    expect(details.units).toEqual(expect.arrayContaining([
      { label: 'Row 3', cellIndexes: [19, 21] },
      { label: 'Row 7', cellIndexes: [54, 57] },
      { label: 'Column 2', cellIndexes: [19, 73] },
      { label: 'Column 4', cellIndexes: [21, 57] },
      { label: 'Box 7', cellIndexes: [54, 73] },
    ]))
    expect(details.strategy.summary).toBe(
      'Four cells contain four digits with one non-restricted candidate.',
    )
    expect(details.strategy.evidence).toEqual([
      'Pattern: 4 cells with candidate union {1, 2, 5, 7}.',
      'Conclusion: eliminate 7 from r7c1; candidates {4, 7} -> {4}.',
      'WXYZ-Wing: the pattern union contains exactly four candidates {1, 2, 5, 7}.',
      'Restricted candidate 1: r3c4, r7c4; all occurrences share Column 4.',
      'Restricted candidate 2: r3c2, r3c4; all occurrences share Row 3.',
      'Restricted candidate 5: r3c2, r9c2; all occurrences share Column 2.',
      'Non-restricted candidate 7: r7c4, r9c2.',
      'Eliminate 7 from r7c1: r7c1 sees r7c4 through Row 7 and r9c2 through Box 7.',
    ])
  })
})