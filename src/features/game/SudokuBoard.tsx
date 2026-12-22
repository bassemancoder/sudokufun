import { Component } from 'react'
import { SUDOKU } from '../../constants'
import type { GameViewModel } from '../../application/GameController'
import type { CandidateColor } from '../../domain/game/GameSnapshot'
import {
  createCompletionSelection,
  type CompletionSelection,
  type CompletionVariant,
} from './CompletionCelebration'
import { CompletionCelebrationView } from './CompletionCelebrationView'
import { DiscoveryLinkOverlay } from './DiscoveryLinkOverlay'
import styles from './GamePage.module.css'

interface SudokuBoardProps {
  readonly view: GameViewModel
  readonly onSelectCell: (cellIndex: number) => void
  readonly readOnly?: boolean
}

interface SudokuBoardState {
  readonly selection: CompletionSelection | null
  readonly previousVariant: CompletionVariant | null
}

const COMPLETION_WAVE_STEP_MS = 28
const COMPLETION_RIPPLE_STEP_MS = 90
const COMPLETION_BOX_STEP_MS = 520
const COMPLETION_BOX_CELL_STEP_MS = 45

const BOARD_VARIANT_CLASSES: Record<CompletionVariant, string> = {
  confetti: styles.boardConfetti,
  ripple: styles.boardRipple,
  'box-cascade': styles.boardBoxCascade,
  'chain-reaction': styles.boardChain,
}

export class SudokuBoard extends Component<SudokuBoardProps, SudokuBoardState> {
  public state: SudokuBoardState = {
    selection: null,
    previousVariant: null,
  }

  public componentDidMount(): void {
    if (this.shouldCelebrate(this.props)) this.startCelebration()
  }

  public componentDidUpdate(previousProps: SudokuBoardProps): void {
    const wasCelebrating = this.shouldCelebrate(previousProps)
    const shouldCelebrate = this.shouldCelebrate(this.props)
    if (!wasCelebrating && shouldCelebrate) this.startCelebration()
    if (wasCelebrating && !shouldCelebrate && this.state.selection !== null) {
      this.setState({ selection: null })
    }
  }

  public render() {
    const selection = this.shouldCelebrate(this.props) ? this.state.selection : null
    const className = selection === null
      ? styles.board
      : `${styles.board} ${styles.boardComplete} ${BOARD_VARIANT_CLASSES[selection.variant]}`
    return <div className={className} data-complete={this.props.view.isComplete} data-completion-variant={selection?.variant} onClick={(event) => event.stopPropagation()} role="grid" aria-label="Sudoku board">
      {this.props.view.values.map((value, cellIndex) => this.renderCell(value, cellIndex, selection?.variant ?? null))}
      {(this.props.view.hint === null || !this.props.view.hintRevealed) && <DiscoveryLinkOverlay
        digit={this.props.view.selectedDigit}
        links={this.props.view.discovery.strongLinks}
      />}
      {selection !== null && <CompletionCelebrationView selection={selection}/>}
    </div>
  }

  private startCelebration(): void {
    this.setState((state) => {
      const selection = createCompletionSelection(
        this.props.view.values,
        state.previousVariant,
      )
      return { selection, previousVariant: selection.variant }
    })
  }

  private shouldCelebrate(props: SudokuBoardProps): boolean {
    return props.view.isComplete && props.view.completionCelebration && !props.readOnly
  }

  private renderCell(value: number, cellIndex: number, variant: CompletionVariant | null) {
    const notes = this.props.view.notes[cellIndex]
    const classNames = this.getCellClassNames(value, cellIndex, notes)
    const animationDelay = variant === null
      ? undefined
      : `${this.completionDelay(cellIndex, variant)}ms`

    return <button aria-label={`Row ${Math.floor(cellIndex / SUDOKU.size) + 1}, column ${(cellIndex % SUDOKU.size) + 1}${value ? `, ${value}` : ''}`} aria-selected={this.props.view.selectedCell === cellIndex || this.props.view.discovery.inspectorCells.has(cellIndex)} className={classNames.join(' ')} data-cell-index={cellIndex} data-cell-value={value} data-common-visibility={this.props.view.discovery.commonVisibilityCells.has(cellIndex)} data-given={this.props.view.givens[cellIndex] !== SUDOKU.emptyCell} data-hint-pivot={this.props.view.hintRevealed && this.props.view.hint?.pivotCell === cellIndex} data-hint-premise={this.props.view.hintRevealed && (this.props.view.hint?.premiseCells.includes(cellIndex) ?? false)} data-hint-target={this.isHintConclusionCell(cellIndex)} data-inspector-selected={this.props.view.discovery.inspectorCells.has(cellIndex)} data-note-count={notes.length} data-number-match={this.getNumberMatch(value, notes)} disabled={this.props.readOnly} key={cellIndex} onClick={() => this.props.onSelectCell(cellIndex)} role="gridcell" style={animationDelay === undefined ? undefined : { animationDelay }} type="button">{value !== 0 ? value : this.renderNotes(notes, cellIndex)}</button>
  }

  private completionDelay(cellIndex: number, variant: CompletionVariant): number {
    if (variant === 'ripple') {
      const row = Math.floor(cellIndex / SUDOKU.size)
      const column = cellIndex % SUDOKU.size
      const center = Math.floor(SUDOKU.size / 2)
      return (Math.abs(row - center) + Math.abs(column - center)) * COMPLETION_RIPPLE_STEP_MS
    }
    if (variant === 'box-cascade') {
      const row = Math.floor(cellIndex / SUDOKU.size)
      const column = cellIndex % SUDOKU.size
      const boxRow = Math.floor(row / SUDOKU.boxSize)
      const boxColumn = Math.floor(column / SUDOKU.boxSize)
      const centerBox = Math.floor(SUDOKU.boxSize / 2)
      const boxDistance = Math.abs(boxRow - centerBox) + Math.abs(boxColumn - centerBox)
      const localStep = row % SUDOKU.boxSize + column % SUDOKU.boxSize
      return boxDistance * COMPLETION_BOX_STEP_MS + localStep * COMPLETION_BOX_CELL_STEP_MS
    }
    if (variant === 'confetti') {
      return (Math.floor(cellIndex / SUDOKU.size) + cellIndex % SUDOKU.size) * COMPLETION_WAVE_STEP_MS
    }
    return 0
  }

  private getCellClassNames(value: number, cellIndex: number, notes: readonly number[]): string[] {
    const view = this.props.view
    const showDiscovery = view.hint === null || !view.hintRevealed
    const conditionalClasses: readonly [boolean, string][] = [
      [view.givens[cellIndex] !== SUDOKU.emptyCell, styles.given],
      [view.selectedCell === cellIndex, styles.selected],
      [value !== SUDOKU.emptyCell && value === view.selectedDigit, styles.matching],
      [view.showDoubles && notes.length === 2, styles.double],
      [view.showTriples && notes.length === 3, styles.triple],
      [showDiscovery && view.discovery.commonVisibilityCells.has(cellIndex), styles.discoveryCommonVisibility],
      [showDiscovery && view.discovery.inspectorCells.has(cellIndex), styles.discoveryInspectorCell],
      [this.getNumberMatch(value, notes) === 'candidate', styles.candidateMatching],
      [view.conflictCells.has(cellIndex), styles.conflict],
      [view.wrongCells.has(cellIndex), styles.wrong],
      [view.hintRevealed && (view.hint?.premiseCells.includes(cellIndex) ?? false), styles.hintPremise],
      [this.isHintConclusionCell(cellIndex), styles.hintTarget],
      [view.hintRevealed && view.hint?.pivotCell === cellIndex, styles.hintPivot],
    ]

    return [styles.cell, ...conditionalClasses.filter(([applies]) => applies).map(([, className]) => className)]
  }

  private getNumberMatch(value: number, notes: readonly number[]): 'value' | 'candidate' | undefined {
    const selectedDigit = this.props.view.selectedDigit
    if (selectedDigit === null) return undefined
    if (value === selectedDigit) return 'value'
    if (value === SUDOKU.emptyCell && notes.includes(selectedDigit)) return 'candidate'
    return undefined
  }

  private renderNotes(notes: readonly number[], cellIndex: number) {
    return <span className={styles.notes} aria-hidden="true" data-candidate-grid>{SUDOKU.digits.map((digit) => {
      const isEliminated = this.props.view.hintRevealed && (this.props.view.hint?.eliminations.some((item) =>
        item.cellIndex === cellIndex && item.digit === digit,
      ) ?? false)
      const color = this.getCandidateColor(cellIndex, digit)
      const className = this.getNoteClassName(notes, digit, isEliminated, color)
      return <span className={className} data-candidate-color={color} data-hint-elimination={isEliminated} data-note-digit={digit} key={digit}>{notes.includes(digit) || isEliminated ? digit : ''}</span>
    })}</span>
  }

  private getNoteClassName(
    notes: readonly number[],
    digit: number,
    isEliminated: boolean,
    color: CandidateColor | null,
  ): string {
    if (isEliminated) return styles.hintNoteElimination
    const baseClass = digit === this.props.view.selectedDigit && notes.includes(digit)
      ? styles.noteMatching
      : styles.note
    if (color === null) return baseClass
    const colorClass = styles[`noteColor${color[0].toUpperCase()}${color.slice(1)}`]
    return `${baseClass} ${colorClass}`
  }

  private getCandidateColor(cellIndex: number, digit: number): CandidateColor | null {
    return this.props.view.candidateColorMarks.find((mark) =>
      mark.cellIndex === cellIndex && mark.digit === digit,
    )?.color ?? null
  }

  private isHintConclusionCell(cellIndex: number): boolean {
    if (!this.props.view.hintRevealed) return false
    const hint = this.props.view.hint
    return hint?.placement?.cellIndex === cellIndex ||
      (hint?.eliminations.some((item) => item.cellIndex === cellIndex) ?? false)
  }
}