import type { Potential } from './Potential'

export class InferenceResult {
  private readonly potentials: ReadonlyMap<string, Potential>
  private readonly parents: ReadonlyMap<string, string | null>
  public readonly contradiction: Potential | null

  public constructor(
    potentials: ReadonlyMap<string, Potential>,
    parents: ReadonlyMap<string, string | null>,
    contradiction: Potential | null,
  ) {
    this.potentials = potentials
    this.parents = parents
    this.contradiction = contradiction
  }

  public getPotentials(): readonly Potential[] {
    return [...this.potentials.values()]
  }

  public has(potential: Potential): boolean {
    return this.potentials.has(potential.key)
  }

  public getPath(potential: Potential): readonly Potential[] {
    const path: Potential[] = []
    let key: string | null | undefined = potential.key
    while (key !== null && key !== undefined) {
      const current = this.potentials.get(key)
      if (current === undefined) break
      path.push(current)
      key = this.parents.get(key)
    }
    return path.reverse()
  }
}