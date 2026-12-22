import { SUDOKU } from '../../../constants'
import { SudokuGrid } from '../../SudokuGrid'
import { SudokuTopology } from '../../SudokuTopology'
import { AlgorithmXSolver } from '../../solver/AlgorithmXSolver'
import { LogicalBoard } from '../LogicalBoard'
import type { LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

export class ContradictionStrategy extends LogicalStrategy {
  private readonly solver: AlgorithmXSolver
  private readonly topology: SudokuTopology

  public constructor(
    solver = new AlgorithmXSolver(),
    topology = new SudokuTopology(),
  ) {
    super()
    this.solver = solver
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    const baseValues = [...board.toGrid().getValues()]
    for (let cellIndex = 0; cellIndex < SUDOKU.cellCount; cellIndex += 1) {
      if (!board.isEmpty(cellIndex)) continue
      for (const digit of board.getCandidates(cellIndex)) {
        const assumedValues = [...baseValues]
        assumedValues[cellIndex] = digit
        if (this.solver.solve(new SudokuGrid(assumedValues)).status === 'none') {
          return {
            techniqueId: TECHNIQUE_IDS.contradictionForcingChain,
            difficulty: 'expert',
            premiseCells: [cellIndex, ...this.topology.getPeers(cellIndex)],
            eliminations: [{ cellIndex, digit }],
            placement: null,
          }
        }
      }
    }
    return null
  }
}