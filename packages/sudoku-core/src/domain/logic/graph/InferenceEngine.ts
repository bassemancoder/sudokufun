import type { CandidateGraph } from './CandidateGraph'
import { CandidateNode } from './CandidateNode'
import { InferenceResult } from './InferenceResult'
import { Potential } from './Potential'

export class InferenceEngine {
  public propagate(graph: CandidateGraph, assumption: Potential): InferenceResult {
    const potentials = new Map<string, Potential>()
    const parents = new Map<string, string | null>()
    const pending: Potential[] = []
    this.addPotential(assumption, null, potentials, parents, pending)

    while (pending.length > 0) {
      const current = pending.shift()!
      if (potentials.has(current.opposite().key)) {
        return new InferenceResult(potentials, parents, current)
      }
      const neighborKeys = current.isTrue
        ? graph.getWeakNeighbors(current.node.key)
        : graph.getStrongNeighbors(current.node.key)
      for (const neighborKey of neighborKeys) {
        const inferred = new Potential(CandidateNode.fromKey(neighborKey), !current.isTrue)
        this.addPotential(inferred, current.key, potentials, parents, pending)
      }
    }
    return new InferenceResult(potentials, parents, null)
  }

  private addPotential(
    potential: Potential,
    parentKey: string | null,
    potentials: Map<string, Potential>,
    parents: Map<string, string | null>,
    pending: Potential[],
  ): void {
    if (potentials.has(potential.key)) return
    potentials.set(potential.key, potential)
    parents.set(potential.key, parentKey)
    pending.push(potential)
  }
}