import { Component } from 'react'
import { SUDOKU } from '../../constants'
import type {
  LessonCellRole,
  LessonExampleCell,
  LessonExampleLink,
  LessonVisualExample,
} from '../../domain/lessons/LessonExampleRegistry'
import styles from './LessonsPage.module.css'

const SVG_CELL_SIZE = 100
const SVG_CELL_CENTER = SVG_CELL_SIZE / 2
const SVG_LINK_LABEL_OFFSET = 8

interface LessonExampleBoardProps {
  readonly example: LessonVisualExample
}

export class LessonExampleBoard extends Component<LessonExampleBoardProps> {
  public render() {
    const populatedCells = new Map(
      this.props.example.cells.map((exampleCell) => [exampleCell.cellIndex, exampleCell]),
    )
    return <figure className={styles.exampleFigure} data-lesson-diagram>
      <div
        aria-label={`${this.props.example.title}. ${this.props.example.caption}`}
        className={styles.lessonBoard}
        role="img"
      >
        {Array.from({ length: SUDOKU.cellCount }, (_, cellIndex) =>
          this.renderCell(cellIndex, populatedCells.get(cellIndex)),
        )}
        {this.renderLinks(this.props.example.links)}
      </div>
      <figcaption className={styles.exampleCaption}>
        <p className={styles.eyebrow}>Pattern map</p>
        <h3>{this.props.example.title}</h3>
        <p>{this.props.example.caption}</p>
        <p className={styles.conclusion}>{this.props.example.conclusion}</p>
        <ul className={styles.diagramLegend} aria-label="Diagram legend">
          <li><span className={styles.legendPremise}/>Pattern</li>
          <li><span className={styles.legendGroup}/>Linked group</li>
          <li><span className={styles.legendResult}/>Conclusion</li>
          <li><span className={styles.legendElimination}/>Removed</li>
          <li><span className={styles.legendStrong}/>Strong link</li>
          <li><span className={styles.legendWeak}/>Weak link</li>
          <li><span className={styles.legendImplication}/>Implication</li>
        </ul>
      </figcaption>
    </figure>
  }

  private renderCell(cellIndex: number, exampleCell: LessonExampleCell | undefined) {
    if (exampleCell === undefined) {
      return <span aria-hidden="true" className={styles.lessonCell} data-lesson-cell={cellIndex} key={cellIndex}/>
    }
    const coordinate = this.formatCoordinate(cellIndex)
    const description = exampleCell.value === undefined
      ? `${coordinate}, candidates ${exampleCell.candidates.join(', ')}`
      : `${coordinate}, value ${exampleCell.value}`
    const eliminated = exampleCell.eliminatedCandidates ?? []
    const ariaLabel = eliminated.length === 0
      ? description
      : `${description}; remove ${eliminated.join(', ')}`
    return <span
      aria-label={ariaLabel}
      className={`${styles.lessonCell} ${this.getRoleClass(exampleCell.role)}`}
      data-example-cell={coordinate}
      data-example-role={exampleCell.role}
      data-lesson-cell={cellIndex}
      key={cellIndex}
    >
      <span className={styles.lessonCoordinate}>{coordinate}</span>
      {exampleCell.label !== undefined && <span className={styles.lessonCellLabel}>{exampleCell.label}</span>}
      {exampleCell.value === undefined
        ? this.renderCandidates(exampleCell)
        : <strong className={styles.lessonValue}>{exampleCell.value}</strong>}
    </span>
  }

  private renderCandidates(exampleCell: LessonExampleCell) {
    const emphasized = new Set(exampleCell.emphasizedCandidates ?? [])
    const eliminated = new Set(exampleCell.eliminatedCandidates ?? [])
    return <span className={styles.lessonCandidates} aria-hidden="true">
      {SUDOKU.digits.map((digit) => {
        const isPresent = exampleCell.candidates.includes(digit)
        const className = eliminated.has(digit)
          ? styles.lessonCandidateEliminated
          : emphasized.has(digit)
            ? styles.lessonCandidateEmphasized
            : styles.lessonCandidate
        return <span className={className} key={digit}>{isPresent ? digit : ''}</span>
      })}
    </span>
  }

  private renderLinks(links: readonly LessonExampleLink[]) {
    if (links.length === 0) return null
    return <svg aria-hidden="true" className={styles.lessonLinks} viewBox="0 0 900 900">
      <defs>
        <marker id="lesson-arrow" markerHeight="24" markerUnits="userSpaceOnUse" markerWidth="24" orient="auto" refX="22" refY="12">
          <path className={styles.lessonArrow} d="M0,0 L24,12 L0,24 z"/>
        </marker>
      </defs>
      {links.map((item, index) => {
        const start = this.getCellCenter(item.fromCell)
        const end = this.getCellCenter(item.toCell)
        return <g key={`${item.fromCell}-${item.toCell}-${index}`}>
          <line
            className={this.getLinkClass(item)}
            markerEnd={item.kind === 'implication' ? 'url(#lesson-arrow)' : undefined}
            x1={start.x}
            x2={end.x}
            y1={start.y}
            y2={end.y}
          />
          {item.digit !== undefined && <text
            className={styles.lessonLinkDigit}
            x={(start.x + end.x) / 2}
            y={(start.y + end.y) / 2 - SVG_LINK_LABEL_OFFSET}
          >{item.digit}</text>}
        </g>
      })}
    </svg>
  }

  private getCellCenter(cellIndex: number): { readonly x: number; readonly y: number } {
    return {
      x: (cellIndex % SUDOKU.size) * SVG_CELL_SIZE + SVG_CELL_CENTER,
      y: Math.floor(cellIndex / SUDOKU.size) * SVG_CELL_SIZE + SVG_CELL_CENTER,
    }
  }

  private getRoleClass(role: LessonCellRole): string {
    const classes: Record<LessonCellRole, string> = {
      premise: styles.lessonPremise,
      support: styles.lessonSupport,
      'group-a': styles.lessonGroupA,
      'group-b': styles.lessonGroupB,
      result: styles.lessonResult,
    }
    return classes[role]
  }

  private getLinkClass(item: LessonExampleLink): string {
    if (item.kind === 'strong') return styles.lessonStrongLink
    if (item.kind === 'weak') return styles.lessonWeakLink
    return styles.lessonImplicationLink
  }

  private formatCoordinate(cellIndex: number): string {
    return `R${Math.floor(cellIndex / SUDOKU.size) + 1}C${(cellIndex % SUDOKU.size) + 1}`
  }
}
