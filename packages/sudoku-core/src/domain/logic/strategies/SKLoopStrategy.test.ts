import { describe, expect, it } from 'vitest'
import { SudokuGrid } from '../../SudokuGrid'
import { LogicalBoard } from '../LogicalBoard'
import { SKLoopStrategy } from './SKLoopStrategy'

describe('SKLoopStrategy', () => {
  it('finds the published Easter Monster Type 2 loop', () => {
    const grid = SudokuGrid.fromString(
      '100000002090400050006000700050903000000070000000850040700000600030009080002000001',
    )
    const board = new LogicalBoard(grid)

    const step = new SKLoopStrategy().find(board)

    expect(step?.techniqueId).toBe('sk-loop')
    expect(step?.eliminations.length).toBeGreaterThan(0)
    expect(step?.chainDepth).toBe(8)
  })

  it('rejects the pattern without all four solved rectangle corners', () => {
    const grid = SudokuGrid.fromString(
      '100000002000400050006000700050903000000070000000850040700000600030009080002000001',
    )
    const board = new LogicalBoard(grid)

    expect(new SKLoopStrategy().find(board)).toBeNull()
  })
})