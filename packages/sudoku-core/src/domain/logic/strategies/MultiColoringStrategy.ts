import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface ColorComponent {
  readonly colors: ReadonlyMap<number, 0 | 1>
}

export class MultiColoringStrategy extends LogicalStrategy {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (const digit of SUDOKU.digits) {
      const components = this.buildComponents(board, digit)
      for (let firstIndex = 0; firstIndex < components.length; firstIndex += 1) {
        for (let secondIndex = firstIndex + 1; secondIndex < components.length; secondIndex += 1) {
          const first = components[firstIndex]
          const second = components[secondIndex]
          const typeOne = this.findTypeOne(board, digit, first, second)
          if (typeOne !== null) return typeOne
          const typeTwo = this.findTypeTwo(digit, first, second)
          if (typeTwo !== null) return typeTwo
          const reverseTypeTwo = this.findTypeTwo(digit, second, first)
          if (reverseTypeTwo !== null) return reverseTypeTwo
        }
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
    for (const startCell of [...adjacency.keys()].sort((a, b) => a - b)) {
      if (visited.has(startCell)) continue
      const colors = new Map<number, 0 | 1>([[startCell, 0]])
      const pending = [startCell]
      while (pending.length > 0) {
        const cell = pending.shift()!
        visited.add(cell)
        const nextColor = colors.get(cell) === 0 ? 1 : 0
        for (const neighbor of adjacency.get(cell) ?? []) {
          if (!colors.has(neighbor)) {
            colors.set(neighbor, nextColor)
            pending.push(neighbor)
          }
        }
      }
      if (colors.size >= 2) components.push({ colors })
    }
    return components
  }

  private findTypeOne(
    board: LogicalBoard,
    digit: number,
    first: ColorComponent,
    second: ColorComponent,
  ): LogicalStep | null {
    for (const firstColor of [0, 1] as const) {
      for (const secondColor of [0, 1] as const) {
        const firstNodes = this.nodes(first, firstColor)
        const secondNodes = this.nodes(second, secondColor)
        if (!this.anySee(firstNodes, secondNodes)) continue
        const oppositeFirst = this.nodes(first, firstColor === 0 ? 1 : 0)
        const oppositeSecond = this.nodes(second, secondColor === 0 ? 1 : 0)
        const colored = new Set([...first.colors.keys(), ...second.colors.keys()])
        const eliminations = Array.from({ length: SUDOKU.cellCount }, (_, index) => index)
          .filter((cellIndex) =>
            !colored.has(cellIndex) &&
            board.getCandidates(cellIndex).has(digit) &&
            this.seesAny(cellIndex, oppositeFirst) &&
            this.seesAny(cellIndex, oppositeSecond),
          )
          .map((cellIndex) => ({ cellIndex, digit }))
        if (eliminations.length > 0) {
          return this.createStep(
            [...firstNodes, ...secondNodes, ...oppositeFirst, ...oppositeSecond],
            eliminations,
          )
        }
      }
    }
    return null
  }

  private findTypeTwo(
    digit: number,
    target: ColorComponent,
    other: ColorComponent,
  ): LogicalStep | null {
    for (const targetColor of [0, 1] as const) {
      const targetNodes = this.nodes(target, targetColor)
      const seesFirstColor = targetNodes.some((cell) => this.seesAny(cell, this.nodes(other, 0)))
      const seesSecondColor = targetNodes.some((cell) => this.seesAny(cell, this.nodes(other, 1)))
      if (!seesFirstColor || !seesSecondColor) continue
      const eliminations = targetNodes.map((cellIndex) => ({ cellIndex, digit }))
      return this.createStep(
        [...targetNodes, ...other.colors.keys()],
        eliminations,
      )
    }
    return null
  }

  private createStep(
    premiseCells: readonly number[],
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.multiColoring,
      difficulty: 'expert',
      premiseCells: [...new Set(premiseCells)],
      eliminations,
      placement: null,
    }
  }

  private nodes(component: ColorComponent, color: 0 | 1): number[] {
    return [...component.colors]
      .filter(([, nodeColor]) => nodeColor === color)
      .map(([cellIndex]) => cellIndex)
  }

  private anySee(first: readonly number[], second: readonly number[]): boolean {
    return first.some((cell) => this.seesAny(cell, second))
  }

  private seesAny(cellIndex: number, others: readonly number[]): boolean {
    const peers = new Set(this.topology.getPeers(cellIndex))
    return others.some((otherCell) => peers.has(otherCell))
  }

  private addEdge(adjacency: Map<number, Set<number>>, first: number, second: number): void {
    if (!adjacency.has(first)) adjacency.set(first, new Set())
    if (!adjacency.has(second)) adjacency.set(second, new Set())
    adjacency.get(first)!.add(second)
    adjacency.get(second)!.add(first)
  }
}
