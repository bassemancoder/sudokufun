import { describe, expect, it } from 'vitest'
import { LessonRegistry } from '../lessons/LessonRegistry'
import { TECHNIQUE_IDS, TechniqueRegistry } from '@sudokufun/core/logic'
import { HintStrategyInsightBuilder } from './HintStrategyInsightBuilder'

describe('HintStrategyInsightBuilder', () => {
  it('adds canonical teaching content and state evidence for every technique', () => {
    const techniques = new TechniqueRegistry().getAll()
    const lessons = new LessonRegistry()
    const builder = new HintStrategyInsightBuilder()

    expect(techniques).toHaveLength(44)
    techniques.forEach((technique) => {
      const insight = builder.build(
        technique.id,
        [{ cellIndex: 0, coordinate: 'r1c1', value: 0, candidates: [1, 2] }],
        [{
          cellIndex: 1,
          coordinate: 'r1c2',
          action: 'eliminate',
          digits: [1],
          valueBefore: 0,
          valueAfter: 0,
          candidatesBefore: [1, 3],
          candidatesAfter: [3],
        }],
      )
      const lesson = lessons.get(technique.id)

      expect(insight.summary).toBe(lesson.summary)
      expect(insight.rule).toBe(lesson.rule)
      expect(insight.lessonNumber).toBe(technique.lessonNumber)
      expect(insight.difficulty).toBe(technique.difficulty)
      expect(insight.evidence).toEqual(expect.arrayContaining([
        'Pattern: 1 cell with candidate union {1, 2}.',
        'Conclusion: eliminate 1 from r1c2; candidates {1, 3} -> {3}.',
      ]))
    })
  })

  it.each([
    [TECHNIQUE_IDS.xyWing, [1, 2]],
    [TECHNIQUE_IDS.xyzWing, [1, 2, 3]],
  ] as const)('identifies the %s pivot and wing cells', (techniqueId, pivotCandidates) => {
    const insight = new HintStrategyInsightBuilder().build(
      techniqueId,
      [
        { cellIndex: 10, coordinate: 'r2c2', value: 0, candidates: pivotCandidates },
        { cellIndex: 11, coordinate: 'r2c3', value: 0, candidates: [1, 3] },
        { cellIndex: 19, coordinate: 'r3c2', value: 0, candidates: [2, 3] },
      ],
      [],
    )

    expect(insight.evidence).toContain(
      `Pivot cell: r2c2 with candidates {${pivotCandidates.join(', ')}}.`,
    )
    expect(insight.evidence).toContain(
      'Wing cells: r2c3 {1, 3} and r3c2 {2, 3}.',
    )
  })
})