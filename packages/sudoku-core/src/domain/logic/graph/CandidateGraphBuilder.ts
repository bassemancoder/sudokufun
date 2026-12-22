import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import type { LogicalBoard } from '../LogicalBoard'
import { CombinationBuilder } from '../CombinationBuilder'
import { CandidateGraph } from './CandidateGraph'
import { CandidateNode } from './CandidateNode'

export class CandidateGraphBuilder {
  private readonly topology: SudokuTopology
  private readonly combinations: CombinationBuilder

  public constructor(
    topology = new SudokuTopology(),
    combinations = new CombinationBuilder(),
  ) {
    this.topology = topology
    this.combinations = combinations
  }

  public build(board: LogicalBoard): CandidateGraph {
    const graph = new CandidateGraph()
    this.addCellLinks(board, graph)
    this.addHouseLinks(board, graph)
    return graph
  }

  private addCellLinks(board: LogicalBoard, graph: CandidateGraph): void {
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      const candidates = [...board.getCandidates(cellIndex)]
      for (const [firstDigit, secondDigit] of this.combinations.build(candidates, 2)) {
        const first = new CandidateNode(cellIndex, firstDigit)
        const second = new CandidateNode(cellIndex, secondDigit)
        if (candidates.length === 2) graph.addStrongLink(first, second)
        else graph.addWeakLink(first, second)
      }
    }
  }

  private addHouseLinks(board: LogicalBoard, graph: CandidateGraph): void {
    for (const house of this.topology.getHouses()) {
      for (const digit of SUDOKU.digits) {
        const cells = house.filter((cellIndex) => board.getCandidates(cellIndex).has(digit))
        for (const [firstCell, secondCell] of this.combinations.build(cells, 2)) {
          const first = new CandidateNode(firstCell, digit)
          const second = new CandidateNode(secondCell, digit)
          if (cells.length === 2) graph.addStrongLink(first, second)
          else graph.addWeakLink(first, second)
        }
      }
    }
  }
}