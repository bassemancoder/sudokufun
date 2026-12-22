import { SUDOKU } from '../../constants'
import { LessonRegistry } from '../lessons/LessonRegistry'
import { SudokuTopology } from '@sudokufun/core/model'
import { TECHNIQUE_IDS, type TechniqueId } from '@sudokufun/core/logic'
import type {
  HintCellDetail,
  HintConclusionDetail,
  HintStrategyInsight,
} from './HintProposal'

export class HintStrategyInsightBuilder {
  private readonly lessons: LessonRegistry
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(
    lessons = new LessonRegistry(),
    topology = new SudokuTopology(),
  ) {
    this.lessons = lessons
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(topology.getPeers(cellIndex)),
    )
  }

  public build(
    techniqueId: TechniqueId | null,
    premises: readonly HintCellDetail[],
    conclusions: readonly HintConclusionDetail[],
  ): HintStrategyInsight {
    if (techniqueId === null) return this.buildCorrectionInsight(conclusions)
    const lesson = this.lessons.get(techniqueId)
    const evidence = this.buildGenericEvidence(premises, conclusions)
    if (techniqueId === TECHNIQUE_IDS.xyWing || techniqueId === TECHNIQUE_IDS.xyzWing) {
      evidence.splice(1, 0, ...this.buildThreeCellWingEvidence(premises))
    }
    if (techniqueId === TECHNIQUE_IDS.wxyzWing) {
      evidence.push(...this.buildWxyzEvidence(premises, conclusions))
    }
    return {
      summary: lesson.summary,
      rule: lesson.rule,
      lessonNumber: lesson.technique.lessonNumber,
      difficulty: lesson.technique.difficulty,
      uniquenessDependent: lesson.technique.uniquenessDependent,
      evidence,
    }
  }

  private buildCorrectionInsight(
    conclusions: readonly HintConclusionDetail[],
  ): HintStrategyInsight {
    const correction = conclusions.find((item) => item.action === 'correct')
    return {
      summary: 'An entered digit does not match the puzzle solution.',
      rule: 'Correct the entry before continuing with logical strategies.',
      lessonNumber: null,
      difficulty: null,
      uniquenessDependent: false,
      evidence: correction === undefined ? [] : [
        `Correction: replace ${correction.valueBefore} with ${correction.valueAfter} at ${correction.coordinate}.`,
      ],
    }
  }

  private buildGenericEvidence(
    premises: readonly HintCellDetail[],
    conclusions: readonly HintConclusionDetail[],
  ): string[] {
    const union = this.uniqueDigits(premises.flatMap((cell) => cell.candidates))
    const cellLabel = premises.length === 1 ? 'cell' : 'cells'
    const evidence = [
      `Pattern: ${premises.length} ${cellLabel} with candidate union ${this.candidateSet(union)}.`,
    ]
    conclusions.forEach((conclusion) => {
      if (conclusion.action === 'eliminate') {
        evidence.push(
          `Conclusion: eliminate ${conclusion.digits.join(', ')} from ${conclusion.coordinate}; candidates ${this.candidateSet(conclusion.candidatesBefore)} -> ${this.candidateSet(conclusion.candidatesAfter)}.`,
        )
      } else {
        const verb = conclusion.action === 'correct' ? 'correct' : 'place'
        evidence.push(
          `Conclusion: ${verb} ${conclusion.valueAfter} at ${conclusion.coordinate}; candidates ${this.candidateSet(conclusion.candidatesBefore)} -> {}.`,
        )
      }
    })
    return evidence
  }

  private buildWxyzEvidence(
    premises: readonly HintCellDetail[],
    conclusions: readonly HintConclusionDetail[],
  ): string[] {
    if (premises.length !== 4) return []
    const union = this.uniqueDigits(premises.flatMap((cell) => cell.candidates))
    if (union.length !== 4) return []
    const occurrences = new Map(union.map((digit) => [
      digit,
      premises.filter((cell) => cell.candidates.includes(digit)),
    ]))
    const restricted = union.filter((digit) => {
      const cells = occurrences.get(digit) ?? []
      return cells.length >= 2 && cells.every((cell, index) =>
        cells.slice(index + 1).every((other) => this.peerSets[cell.cellIndex].has(other.cellIndex)),
      )
    })
    const nonRestricted = union.filter((digit) => !restricted.includes(digit))
    if (restricted.length !== 3 || nonRestricted.length !== 1) return []
    const freeDigit = nonRestricted[0]
    const freeOccurrences = occurrences.get(freeDigit) ?? []
    if (freeOccurrences.length < 2) return []
    const targets = conclusions.filter((conclusion) =>
      conclusion.action === 'eliminate' && conclusion.digits.includes(freeDigit),
    )
    if (targets.length === 0 || targets.some((target) =>
      freeOccurrences.some((occurrence) =>
        this.sharedHouse(target.cellIndex, occurrence.cellIndex) === null,
      ),
    )) return []

    return [
      `WXYZ-Wing: the pattern union contains exactly four candidates ${this.candidateSet(union)}.`,
      ...restricted.map((digit) => {
        const cells = occurrences.get(digit) ?? []
        const coordinates = cells.map((cell) => cell.coordinate).join(', ')
        const house = this.commonHouse(cells.map((cell) => cell.cellIndex))
        return house === null
          ? `Restricted candidate ${digit}: ${coordinates}; every occurrence pair sees one another.`
          : `Restricted candidate ${digit}: ${coordinates}; all occurrences share ${house}.`
      }),
      `Non-restricted candidate ${freeDigit}: ${freeOccurrences.map((cell) => cell.coordinate).join(', ')}.`,
      ...targets.map((target) => {
        const visibility = freeOccurrences.map((occurrence, index) =>
          `${index === 0 ? `${target.coordinate} sees ` : ''}${occurrence.coordinate} through ${this.sharedHouse(target.cellIndex, occurrence.cellIndex)}`,
        ).join(' and ')
        return `Eliminate ${freeDigit} from ${target.coordinate}: ${visibility}.`
      }),
    ]
  }

  private buildThreeCellWingEvidence(
    premises: readonly HintCellDetail[],
  ): string[] {
    if (premises.length !== 3) return []
    const [pivot, firstWing, secondWing] = premises
    return [
      `Pivot cell: ${pivot.coordinate} with candidates ${this.candidateSet(pivot.candidates)}.`,
      `Wing cells: ${firstWing.coordinate} ${this.candidateSet(firstWing.candidates)} and ${secondWing.coordinate} ${this.candidateSet(secondWing.candidates)}.`,
    ]
  }

  private commonHouse(cellIndexes: readonly number[]): string | null {
    if (cellIndexes.length === 0) return null
    const first = cellIndexes[0]
    const row = this.topology.getRowIndex(first)
    if (cellIndexes.every((cell) => this.topology.getRowIndex(cell) === row)) {
      return `Row ${row + 1}`
    }
    const column = this.topology.getColumnIndex(first)
    if (cellIndexes.every((cell) => this.topology.getColumnIndex(cell) === column)) {
      return `Column ${column + 1}`
    }
    const box = this.topology.getBoxIndex(first)
    if (cellIndexes.every((cell) => this.topology.getBoxIndex(cell) === box)) {
      return `Box ${box + 1}`
    }
    return null
  }

  private sharedHouse(first: number, second: number): string | null {
    return this.commonHouse([first, second])
  }

  private candidateSet(digits: readonly number[]): string {
    return `{${digits.join(', ')}}`
  }

  private uniqueDigits(digits: readonly number[]): number[] {
    return [...new Set(digits)].sort((first, second) => first - second)
  }
}