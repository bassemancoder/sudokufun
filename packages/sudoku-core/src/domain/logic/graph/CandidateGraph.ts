import { CandidateNode } from './CandidateNode'

export class CandidateGraph {
  private readonly strongLinks = new Map<number, Set<number>>()
  private readonly weakLinks = new Map<number, Set<number>>()

  public addStrongLink(first: CandidateNode, second: CandidateNode): void {
    this.addLink(this.strongLinks, first.key, second.key)
    this.addWeakLink(first, second)
  }

  public addWeakLink(first: CandidateNode, second: CandidateNode): void {
    this.addLink(this.weakLinks, first.key, second.key)
  }

  public getStrongNeighbors(nodeKey: number): readonly number[] {
    return [...(this.strongLinks.get(nodeKey) ?? [])].sort((first, second) => first - second)
  }

  public getWeakNeighbors(nodeKey: number): readonly number[] {
    return [...(this.weakLinks.get(nodeKey) ?? [])].sort((first, second) => first - second)
  }

  private addLink(links: Map<number, Set<number>>, firstKey: number, secondKey: number): void {
    if (firstKey === secondKey) return
    this.getOrCreate(links, firstKey).add(secondKey)
    this.getOrCreate(links, secondKey).add(firstKey)
  }

  private getOrCreate(links: Map<number, Set<number>>, key: number): Set<number> {
    const existing = links.get(key)
    if (existing !== undefined) return existing
    const values = new Set<number>()
    links.set(key, values)
    return values
  }
}