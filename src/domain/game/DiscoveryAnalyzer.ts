import { SUDOKU } from '../../constants'
import { SudokuGrid } from '@sudokufun/core/model'
import { SudokuTopology } from '@sudokufun/core/model'
import { LogicalBoard } from '@sudokufun/core/logic'
import type { CandidateChange } from '@sudokufun/core/logic'

export interface DiscoveryStrongLink {
  readonly firstCell: number
  readonly secondCell: number
  readonly digit: number
  readonly houseLabels: readonly string[]
}

export interface DiscoveryAnalysis {
  readonly candidatesByCell: readonly (readonly number[])[]
  readonly strongLinks: readonly DiscoveryStrongLink[]
  readonly commonVisibilityCells: ReadonlySet<number>
  readonly candidateUnion: readonly number[]
}

export class DiscoveryAnalyzer {
  private readonly topology: SudokuTopology

  public constructor(topology = new SudokuTopology()) {
    this.topology = topology
  }

  public analyze(
    grid: SudokuGrid,
    priorEliminations: readonly CandidateChange[],
    selectedDigit: number | null,
    focusCells: readonly number[],
  ): DiscoveryAnalysis {
    const board = new LogicalBoard(grid, undefined, this.topology)
    board.eliminate(priorEliminations)
    const candidatesByCell = Array.from(
      { length: SUDOKU.cellCount },
      (_, cellIndex) => [...board.getCandidates(cellIndex)].sort((first, second) => first - second),
    )
    const uniqueFocusCells = [...new Set(focusCells)].filter((cellIndex) =>
      cellIndex >= 0 && cellIndex < SUDOKU.cellCount,
    )
    return {
      candidatesByCell,
      strongLinks: selectedDigit === null
        ? []
        : this.getStrongLinks(candidatesByCell, selectedDigit),
      commonVisibilityCells: uniqueFocusCells.length < 2
        ? new Set()
        : this.getCommonVisibleCells(uniqueFocusCells),
      candidateUnion: this.getCandidateUnion(candidatesByCell, uniqueFocusCells),
    }
  }

  private getStrongLinks(
    candidatesByCell: readonly (readonly number[])[],
    digit: number,
  ): DiscoveryStrongLink[] {
    const links = new Map<string, DiscoveryStrongLink>()
    this.getHouseDefinitions().forEach((house) => {
      const occurrences = house.cells.filter((cellIndex) =>
        candidatesByCell[cellIndex].includes(digit),
      )
      if (occurrences.length !== 2) return
      const [firstCell, secondCell] = occurrences
      const key = `${firstCell}:${secondCell}:${digit}`
      const previous = links.get(key)
      links.set(key, {
        firstCell,
        secondCell,
        digit,
        houseLabels: [...(previous?.houseLabels ?? []), house.label],
      })
    })
    return [...links.values()].sort((first, second) =>
      first.firstCell - second.firstCell || first.secondCell - second.secondCell,
    )
  }

  private getCommonVisibleCells(focusCells: readonly number[]): ReadonlySet<number> {
    const focus = new Set(focusCells)
    const peerSets = focusCells.map((cellIndex) => new Set(this.topology.getPeers(cellIndex)))
    return new Set([...peerSets[0]].filter((cellIndex) =>
      !focus.has(cellIndex) && peerSets.every((peers) => peers.has(cellIndex)),
    ))
  }

  private getCandidateUnion(
    candidatesByCell: readonly (readonly number[])[],
    focusCells: readonly number[],
  ): number[] {
    return [...new Set(focusCells.flatMap((cellIndex) => candidatesByCell[cellIndex]))]
      .sort((first, second) => first - second)
  }

  private getHouseDefinitions(): readonly {
    readonly label: string
    readonly cells: readonly number[]
  }[] {
    return [
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Row ${index + 1}`,
        cells: this.topology.getRowCells(index),
      })),
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Column ${index + 1}`,
        cells: this.topology.getColumnCells(index),
      })),
      ...Array.from({ length: SUDOKU.size }, (_, index) => ({
        label: `Box ${index + 1}`,
        cells: this.topology.getBoxCells(index),
      })),
    ]
  }
}