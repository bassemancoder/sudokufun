import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../constants'
import { SudokuGrid } from '@sudokufun/core/model'
import type { CandidateChange } from '@sudokufun/core/logic'
import { DiscoveryAnalyzer } from './DiscoveryAnalyzer'

describe('DiscoveryAnalyzer', () => {
  it('derives strong links, candidate union, and common visibility', () => {
    const eliminations: CandidateChange[] = []
    for (let cellIndex = 2; cellIndex < SUDOKU.size; cellIndex += 1) {
      eliminations.push({ cellIndex, digit: 7 })
    }
    ;[9, 10, 11, 18, 19, 20].forEach((cellIndex) =>
      eliminations.push({ cellIndex, digit: 7 }),
    )
    const keepCandidates = new Map<number, readonly number[]>([
      [0, [1, 7]],
      [1, [2, 7]],
      [10, [1, 2]],
    ])
    keepCandidates.forEach((candidates, cellIndex) => {
      SUDOKU.digits.filter((digit) => !candidates.includes(digit)).forEach((digit) =>
        eliminations.push({ cellIndex, digit }),
      )
    })

    const analysis = new DiscoveryAnalyzer().analyze(
      SudokuGrid.empty(),
      eliminations,
      7,
      [0, 10],
    )

    expect(analysis.strongLinks).toContainEqual({
      firstCell: 0,
      secondCell: 1,
      digit: 7,
      houseLabels: ['Row 1', 'Box 1'],
    })
    expect(analysis.candidateUnion).toEqual([1, 2, 7])
    expect(analysis.commonVisibilityCells).toContain(1)
  })
})