import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

type Color = 0 | 1

interface ColorComponent {
  readonly colors: ReadonlyMap<number, Color>
}

export class SimpleColoringStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology
  private readonly peerSets: readonly ReadonlySet<number>[]

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
    this.peerSets = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => new Set(topology.getPeers(cellIndex)),
    )
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      for (const component of this.buildComponents(board, digit)) {
        const wrap = this.findColorWrap(digit, component)
        if (wrap !== null) return wrap
        const trap = this.findColorTrap(board, digit, component)
        if (trap !== null) return trap
      }
    }
    return null
  }

  private buildComponents(board: LogicalBoard, digit: number): ColorComponent[] {
    const adjacency = new Map<number, Set<number>>()
    for (const house of this.topology.getHouses()) {
      const cells = house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
      if (cells.length !== 2) continue
      this.addEdge(adjacency, cells[0], cells[1])
    }
    const components: ColorComponent[] = []
    const visited = new Set<number>()
    for (const startCell of [...adjacency.keys()].sort((first, second) => first - second)) {
      if (visited.has(startCell)) continue
      const colors = new Map<number, Color>([[startCell, 0]])
      const pending = [startCell]
      while (pending.length > 0) {
        const cellIndex = pending.shift()!
        visited.add(cellIndex)
        const nextColor: Color = colors.get(cellIndex) === 0 ? 1 : 0
        for (const peer of adjacency.get(cellIndex) ?? []) {
          if (colors.has(peer)) continue
          colors.set(peer, nextColor)
          pending.push(peer)
        }
      }
      components.push({ colors })
    }
    return components
  }

  private findColorWrap(digit: number, component: ColorComponent): LogicalStep | null {
    for (const color of [0, 1] as const) {
      const nodes = this.nodes(component, color)
      const hasConflict = nodes.some((cellIndex, index) =>
        nodes.slice(index + 1).some((other) => this.peerSets[cellIndex].has(other)),
      )
      if (!hasConflict) continue
      return this.createStep(
        component,
        nodes.map((cellIndex) => ({ cellIndex, digit })),
      )
    }
    return null
  }

  private findColorTrap(
    board: LogicalBoard,
    digit: number,
    component: ColorComponent,
  ): LogicalStep | null {
    const firstColor = this.nodes(component, 0)
    const secondColor = this.nodes(component, 1)
    const colored = new Set(component.colors.keys())
    const eliminations = Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) => cellIndex)
      .filter((cellIndex) =>
        !colored.has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit) &&
        this.seesAny(cellIndex, firstColor) &&
        this.seesAny(cellIndex, secondColor),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
    if (eliminations.length === 0) return null
    return this.createStep(
      component,
      eliminations,
    )
  }

  private createStep(
    component: ColorComponent,
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.simpleColoring,
      difficulty: 'hard',
      premiseCells: [...component.colors.keys()],
      eliminations,
      placement: null,
    }
  }

  private nodes(component: ColorComponent, color: Color): number[] {
    return [...component.colors]
      .filter(([, nodeColor]) => nodeColor === color)
      .map(([cellIndex]) => cellIndex)
  }

  private seesAny(cellIndex: number, others: readonly number[]): boolean {
    return others.some((other) => this.peerSets[cellIndex].has(other))
  }

  private addEdge(adjacency: Map<number, Set<number>>, first: number, second: number): void {
    if (!adjacency.has(first)) adjacency.set(first, new Set())
    if (!adjacency.has(second)) adjacency.set(second, new Set())
    adjacency.get(first)!.add(second)
    adjacency.get(second)!.add(first)
  }
}