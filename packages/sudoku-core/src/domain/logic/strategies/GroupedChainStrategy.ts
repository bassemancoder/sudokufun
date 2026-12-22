import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface GroupNode {
  readonly key: string
  readonly cells: readonly number[]
}

interface GroupGraph {
  readonly nodes: readonly GroupNode[]
  readonly strong: ReadonlyMap<string, ReadonlySet<string>>
  readonly weak: ReadonlyMap<string, ReadonlySet<string>>
}

export class GroupedChainStrategy extends LogicalStrategy {
  private static readonly MAXIMUM_NODES = 10
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(this.topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      const graph = this.buildGraph(board, digit)
      const byKey = new Map(graph.nodes.map((node) => [node.key, node]))
      for (const start of graph.nodes) {
        const found = this.search(board, digit, graph, byKey, [start], true)
        if (found !== null) return found
      }
    }
    return null
  }

  private search(
    board: LogicalBoard,
    digit: number,
    graph: GroupGraph,
    byKey: ReadonlyMap<string, GroupNode>,
    chain: readonly GroupNode[],
    expectStrong: boolean,
  ): LogicalStep | null {
    const last = chain.at(-1)!
    const neighbors = expectStrong ? graph.strong.get(last.key) : graph.weak.get(last.key)
    for (const neighborKey of neighbors ?? []) {
      if (chain.some((node) => node.key === neighborKey)) continue
      const next = byKey.get(neighborKey)!
      const nextChain = [...chain, next]
      if (expectStrong && nextChain.length >= 4 && nextChain.some((node) => node.cells.length > 1)) {
        const eliminations = this.findEndpointEliminations(board, digit, nextChain)
        if (eliminations.length > 0) return this.createStep(nextChain, eliminations)
      }
      if (nextChain.length >= GroupedChainStrategy.MAXIMUM_NODES) continue
      const found = this.search(board, digit, graph, byKey, nextChain, !expectStrong)
      if (found !== null) return found
    }
    return null
  }

  private buildGraph(board: LogicalBoard, digit: number): GroupGraph {
    const nodes = this.createNodes(board, digit)
    const strong = new Map<string, Set<string>>()
    const weak = new Map<string, Set<string>>()
    const houseCandidates = this.topology.getHouses().map((house) =>
      house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit)),
    )
    for (let firstIndex = 0; firstIndex < nodes.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < nodes.length; secondIndex += 1) {
        const first = nodes[firstIndex]
        const second = nodes[secondIndex]
        if (first.cells.some((cell) => second.cells.includes(cell))) continue
        const isStrong = houseCandidates.some((candidates) =>
          candidates.length > 1 &&
          first.cells.every((cell) => candidates.includes(cell)) &&
          second.cells.every((cell) => candidates.includes(cell)) &&
          new Set([...first.cells, ...second.cells]).size === candidates.length,
        )
        const isWeak = this.allSee(first.cells, second.cells)
        if (isStrong) this.addEdge(strong, first.key, second.key)
        if (isStrong || isWeak) this.addEdge(weak, first.key, second.key)
      }
    }
    return { nodes, strong, weak }
  }

  private createNodes(board: LogicalBoard, digit: number): GroupNode[] {
    const byKey = new Map<string, GroupNode>()
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (board.getCandidates(cellIndex).has(digit)) this.addNode(byKey, [cellIndex])
    }
    for (let lineIndex = 0; lineIndex < SUDOKU.size; lineIndex += 1) {
      const row = this.topology.getRowCells(lineIndex)
      const column = this.topology.getColumnCells(lineIndex)
      for (let boxIndex = 0; boxIndex < SUDOKU.size; boxIndex += 1) {
        this.addIntersectionNode(byKey, board, digit, row, boxIndex)
        this.addIntersectionNode(byKey, board, digit, column, boxIndex)
      }
    }
    return [...byKey.values()].sort((first, second) => first.key.localeCompare(second.key))
  }

  private addIntersectionNode(
    nodes: Map<string, GroupNode>,
    board: LogicalBoard,
    digit: number,
    line: readonly number[],
    boxIndex: number,
  ): void {
    const cells = line.filter((cellIndex) =>
      this.topology.getBoxIndex(cellIndex) === boxIndex && board.getCandidates(cellIndex).has(digit),
    )
    if (cells.length > 1) this.addNode(nodes, cells)
  }

  private addNode(nodes: Map<string, GroupNode>, cells: readonly number[]): void {
    const sortedCells = [...cells].sort((first, second) => first - second)
    const key = sortedCells.join(',')
    if (!nodes.has(key)) nodes.set(key, { key, cells: sortedCells })
  }

  private findEndpointEliminations(
    board: LogicalBoard,
    digit: number,
    chain: readonly GroupNode[],
  ): CandidateChange[] {
    const first = chain[0]
    const last = chain.at(-1)!
    const premiseCells = new Set(chain.flatMap((node) => node.cells))
    return Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) => cellIndex)
      .filter((cellIndex) =>
        !premiseCells.has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit) &&
        first.cells.every((endpoint) => this.sees(cellIndex, endpoint)) &&
        last.cells.every((endpoint) => this.sees(cellIndex, endpoint)),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private createStep(
    chain: readonly GroupNode[],
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.groupedChain,
      difficulty: 'expert',
      premiseCells: [...new Set(chain.flatMap((node) => node.cells))],
      eliminations,
      placement: null,
      chainDepth: chain.length,
    }
  }

  private allSee(first: readonly number[], second: readonly number[]): boolean {
    return first.every((firstCell) => second.every((secondCell) => this.sees(firstCell, secondCell)))
  }

  private sees(first: number, second: number): boolean {
    return this.peerSets[first].has(second)
  }

  private addEdge(edges: Map<string, Set<string>>, first: string, second: string): void {
    if (!edges.has(first)) edges.set(first, new Set())
    if (!edges.has(second)) edges.set(second, new Set())
    edges.get(first)!.add(second)
    edges.get(second)!.add(first)
  }
}
