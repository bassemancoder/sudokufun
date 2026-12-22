import { describe, expect, it } from 'vitest'
import { SudokuTopology } from './SudokuTopology'

describe('SudokuTopology', () => {
  it('protects shared topology arrays from caller mutation', () => {
    const topology = new SudokuTopology()
    const peers = topology.getPeers(0)

    expect(() => (peers as number[]).pop()).toThrow(TypeError)
    expect(new SudokuTopology().getPeers(0)).toHaveLength(20)
    expect(Object.isFrozen(topology.getHouses())).toBe(true)
    expect(Object.isFrozen(topology.getRowCells(0))).toBe(true)
    expect(Object.isFrozen(topology.getColumnCells(0))).toBe(true)
    expect(Object.isFrozen(topology.getBoxCells(0))).toBe(true)
  })
})