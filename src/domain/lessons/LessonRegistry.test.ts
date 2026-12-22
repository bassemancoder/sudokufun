import { describe, expect, it } from 'vitest'
import { LessonRegistry } from './LessonRegistry'

describe('LessonRegistry', () => {
  it('provides an explanation and highlighted visual for all 44 techniques', () => {
    const lessons = new LessonRegistry().getAll()

    expect(lessons).toHaveLength(44)
    lessons.forEach((lesson) => {
      expect(lesson.summary.length).toBeGreaterThan(10)
      expect(lesson.rule.length).toBeGreaterThan(20)
      expect(lesson.example.length).toBeGreaterThan(20)
      expect(lesson.visual.title.length).toBeGreaterThan(5)
      expect(lesson.visual.caption.length).toBeGreaterThan(20)
      expect(lesson.visual.conclusion.length).toBeGreaterThan(10)
      expect(lesson.visual.cells.length).toBeGreaterThan(0)
      expect(lesson.visual.cells.some((cell) => cell.role === 'result')).toBe(true)
      lesson.visual.cells.forEach((cell) => {
        expect(cell.cellIndex).toBeGreaterThanOrEqual(0)
        expect(cell.cellIndex).toBeLessThan(81)
        cell.candidates.forEach((candidate) => {
          expect(candidate).toBeGreaterThanOrEqual(1)
          expect(candidate).toBeLessThanOrEqual(9)
        })
        cell.eliminatedCandidates?.forEach((candidate) => {
          expect(cell.candidates).toContain(candidate)
        })
      })
      lesson.visual.links.forEach((link) => {
        expect(link.fromCell).toBeGreaterThanOrEqual(0)
        expect(link.fromCell).toBeLessThan(81)
        expect(link.toCell).toBeGreaterThanOrEqual(0)
        expect(link.toCell).toBeLessThan(81)
      })
    })
  })

  it('keeps section lesson numbers in canonical order', () => {
    const registry = new LessonRegistry()

    expect(registry.getBySection('basic').map((lesson) => lesson.technique.lessonNumber))
      .toEqual([1, 2, 3])
    expect(registry.getBySection('master').map((lesson) => lesson.technique.lessonNumber))
      .toEqual([36, 37, 38, 44])
  })
})