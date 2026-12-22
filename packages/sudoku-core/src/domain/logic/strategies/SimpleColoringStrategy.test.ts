import { describe, expect, it } from 'vitest'
import { SUDOKU } from '../../../constants'
import { StrategyTestBoard } from './StrategyTestBoard'
import { SimpleColoringStrategy } from './SimpleColoringStrategy'

describe('SimpleColoringStrategy', () => {
  it('finds a Color Trap', () => {
    const board = createBoard([
      [[0, 3], 'row', 0],
      [[3, 30], 'column', 3],
      [[28, 30], 'row', 3],
    ])

    const step = new SimpleColoringStrategy().find(board)

    expect(step?.techniqueId).toBe('simple-coloring')
    expect(step?.eliminations).toContainEqual({ cellIndex: 10, digit: 1 })
  })

  it('finds a Color Wrap', () => {
    const board = createBoard([
      [[0, 1], 'row', 0],
      [[1, 10], 'column', 1],
    ])

    const step = new SimpleColoringStrategy().find(board)

    expect(step?.techniqueId).toBe('simple-coloring')
    expect(step?.eliminations).toEqual(expect.arrayContaining([
      { cellIndex: 0, digit: 1 },
      { cellIndex: 10, digit: 1 },
    ]))
  })
})

type ConjugateDefinition = readonly [
  readonly [number, number],
  'row' | 'column',
  number,
]

function createBoard(definitions: readonly ConjugateDefinition[]) {
  const retained = new Set(definitions.flatMap(([cells]) => [...cells]))
  const restricted = new Set<number>()
  for (const [, orientation, index] of definitions) {
    const house = Array.from({ length: SUDOKU.size }, (_, offset) =>
      orientation === 'row' ? index * SUDOKU.size + offset : offset * SUDOKU.size + index,
    )
    house.filter((cellIndex) => !retained.has(cellIndex)).forEach((cellIndex) => {
      restricted.add(cellIndex)
    })
  }
  return new StrategyTestBoard().create(
    [...restricted].map((cellIndex) => [cellIndex, [2]] as const),
  )
}