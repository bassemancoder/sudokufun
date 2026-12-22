import { Component } from 'react'
import { SUDOKU } from '../../constants'
import type { DiscoveryStrongLink } from '../../domain/game/DiscoveryAnalyzer'
import styles from './GamePage.module.css'

const SVG_CELL_SIZE = 100
const SVG_CELL_CENTER = SVG_CELL_SIZE / 2
const SVG_BOARD_SIZE = SUDOKU.size * SVG_CELL_SIZE

interface DiscoveryLinkOverlayProps {
  readonly links: readonly DiscoveryStrongLink[]
  readonly digit: number | null
}

export class DiscoveryLinkOverlay extends Component<DiscoveryLinkOverlayProps> {
  public render() {
    if (this.props.links.length === 0 || this.props.digit === null) return null
    const descriptions = this.props.links.map((link) =>
      `${this.coordinate(link.firstCell)} to ${this.coordinate(link.secondCell)} in ${link.houseLabels.join(' and ')}`,
    ).join('; ')
    return <svg
      aria-label={`${this.props.links.length} strong links for candidate ${this.props.digit}: ${descriptions}`}
      className={styles.discoveryLinks}
      role="img"
      viewBox={`0 0 ${SVG_BOARD_SIZE} ${SVG_BOARD_SIZE}`}
    >
      {this.props.links.map((link) => {
        const start = this.center(link.firstCell)
        const end = this.center(link.secondCell)
        return <g key={`${link.firstCell}:${link.secondCell}:${link.digit}`}>
          <line
            className={styles.discoveryStrongLink}
            data-strong-link={`${link.firstCell}:${link.secondCell}`}
            x1={start.x}
            x2={end.x}
            y1={start.y}
            y2={end.y}
          />
          <circle className={styles.discoveryLinkEndpoint} cx={start.x} cy={start.y} r="10"/>
          <circle className={styles.discoveryLinkEndpoint} cx={end.x} cy={end.y} r="10"/>
        </g>
      })}
    </svg>
  }

  private center(cellIndex: number): { readonly x: number; readonly y: number } {
    return {
      x: (cellIndex % SUDOKU.size) * SVG_CELL_SIZE + SVG_CELL_CENTER,
      y: Math.floor(cellIndex / SUDOKU.size) * SVG_CELL_SIZE + SVG_CELL_CENTER,
    }
  }

  private coordinate(cellIndex: number): string {
    return `r${Math.floor(cellIndex / SUDOKU.size) + 1}c${(cellIndex % SUDOKU.size) + 1}`
  }
}