import { describe, expect, it } from 'vitest'
import { StrategyTestBoard } from '../strategies/StrategyTestBoard'
import { CandidateGraphBuilder } from './CandidateGraphBuilder'
import { CandidateNode } from './CandidateNode'
import { InferenceEngine } from './InferenceEngine'
import { Potential } from './Potential'

describe('InferenceEngine', () => {
  it('propagates true through weak links and false through strong links', () => {
    const board = new StrategyTestBoard().create([
      [0, [1, 2]],
      [1, [1, 3]],
      [2, [3, 4]],
      [3, [4, 5]],
      [4, [5, 6]],
      [5, [6, 7]],
      [6, [7, 8]],
      [7, [8, 9]],
      [8, [2, 9]],
    ])
    const graph = new CandidateGraphBuilder().build(board)
    const engine = new InferenceEngine()

    const fromTrue = engine.propagate(graph, new Potential(new CandidateNode(0, 1), true))
    const fromFalse = engine.propagate(graph, new Potential(new CandidateNode(0, 1), false))

    expect(fromTrue.has(new Potential(new CandidateNode(0, 2), false))).toBe(true)
    expect(fromTrue.has(new Potential(new CandidateNode(1, 1), false))).toBe(true)
    expect(fromFalse.has(new Potential(new CandidateNode(0, 2), true))).toBe(true)
  })
})