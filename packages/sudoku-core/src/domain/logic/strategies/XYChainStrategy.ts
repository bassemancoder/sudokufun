import { SUDOKU } from '../../../constants'
import { SudokuTopology } from '../../SudokuTopology'
import { LogicalBoard } from '../LogicalBoard'
import type { CandidateChange, LogicalStep } from '../LogicalStep'
import { LogicalStrategy } from '../LogicalStrategy'
import { TECHNIQUE_IDS } from '../TechniqueRegistry'

interface ChainNode {
  readonly cellIndex: number
  readonly incomingDigit: number
  readonly outgoingDigit: number
}

export class XYChainStrategy extends LogicalStrategy {
  private static readonly MAXIMUM_CHAIN_LENGTH = 12
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    super()
    this.topology = topology
  }

  public find(board: LogicalBoard): LogicalStep | null {
    for (let startCell = 0; startCell < SUDOKU.cellCount; startCell += 1) {
      const candidates = [...board.getCandidates(startCell)]
      if (!board.isEmpty(startCell) || candidates.length !== 2) continue
      for (const startDigit of candidates) {
        const firstOutgoing = candidates.find((digit) => digit !== startDigit)!
        const step = this.search(
          board,
          startDigit,
          [{ cellIndex: startCell, incomingDigit: startDigit, outgoingDigit: firstOutgoing }],
          new Set([startCell]),
        )
        if (step !== null) return step
      }
    }
    return null
  }

  private search(
    board: LogicalBoard,
    startDigit: number,
    chain: readonly ChainNode[],
    visitedCells: ReadonlySet<number>,
  ): LogicalStep | null {
    const last = chain.at(-1)!
    for (const nextCell of this.topology.getPeers(last.cellIndex)) {
      if (visitedCells.has(nextCell)) continue
      const candidates = [...board.getCandidates(nextCell)]
      if (candidates.length !== 2 || !candidates.includes(last.outgoingDigit)) continue
      const outgoingDigit = candidates.find((digit) => digit !== last.outgoingDigit)!
      const nextChain = [
        ...chain,
        { cellIndex: nextCell, incomingDigit: last.outgoingDigit, outgoingDigit },
      ]
      if (outgoingDigit === startDigit && nextChain.length >= 3) {
        const eliminations = this.getEndpointEliminations(board, nextChain, startDigit)
        if (eliminations.length > 0) return this.createStep(nextChain, eliminations)
      }
      if (nextChain.length >= XYChainStrategy.MAXIMUM_CHAIN_LENGTH) continue
      const found = this.search(
        board,
        startDigit,
        nextChain,
        new Set([...visitedCells, nextCell]),
      )
      if (found !== null) return found
    }
    return null
  }

  private getEndpointEliminations(
    board: LogicalBoard,
    chain: readonly ChainNode[],
    digit: number,
  ): CandidateChange[] {
    const firstCell = chain[0].cellIndex
    const lastCell = chain.at(-1)!.cellIndex
    const firstPeers = new Set(this.topology.getPeers(firstCell))
    const chainCells = new Set(chain.map((node) => node.cellIndex))
    return this.topology.getPeers(lastCell)
      .filter((cellIndex) =>
        firstPeers.has(cellIndex) &&
        !chainCells.has(cellIndex) &&
        board.getCandidates(cellIndex).has(digit),
      )
      .map((cellIndex) => ({ cellIndex, digit }))
  }

  private createStep(
    chain: readonly ChainNode[],
    eliminations: readonly CandidateChange[],
  ): LogicalStep {
    return {
      techniqueId: TECHNIQUE_IDS.xyChain,
      difficulty: 'hard',
      premiseCells: chain.map((node) => node.cellIndex),
      eliminations,
      placement: null,
    }
  }
}