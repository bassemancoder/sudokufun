import { Component } from 'react'
import { Link, type NavigateFunction } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eraser, Lightbulb, Link2, ListChecks, Palette, Pencil, Redo2, RotateCcw, Search, Share2, SlidersHorizontal, Trash2, Undo2, WandSparkles, X, type LucideIcon } from 'lucide-react'
import { DurationFormatter } from '../../application/DurationFormatter'
import { GameController, type GameViewModel } from '../../application/GameController'
import type { AppServices } from '../../application/AppServices'
import type { ResolvedPuzzle } from '../../application/PuzzleResolver'
import { CATALOG, SUDOKU } from '../../constants'
import type { PuzzleStatistics } from '../../data/progressModels'
import type { SavedAttempt } from '../../data/progressModels'
import type { HintConclusionDetail } from '../../domain/hint/HintProposal'
import {
  CANDIDATE_COLORS,
  type CandidateColor,
} from '../../domain/game/GameSnapshot'
import { GameTimer } from './GameTimer'
import { SudokuBoard } from './SudokuBoard'
import { TechniqueRegistry, type TechniqueId } from '@sudokufun/core/logic'
import styles from './GamePage.module.css'

interface GamePageProps { readonly services: AppServices; readonly code: string; readonly navigate: NavigateFunction; readonly practiceTechniqueId: TechniqueId | null; readonly practicePage: number }
interface GamePageState { readonly controller: GameController | null; readonly view: GameViewModel | null; readonly priorStatistics: PuzzleStatistics | null; readonly showPriorResult: boolean; readonly showResetConfirmation: boolean; readonly backPath: string; readonly generated: boolean; readonly nextPuzzleCode: string | null; readonly nextPracticePage: number | null; readonly shareStatus: string | null; readonly error: string | null }
type LoadedGameState = Pick<GamePageState, 'priorStatistics' | 'showPriorResult' | 'backPath' | 'generated' | 'nextPuzzleCode' | 'nextPracticePage'>
const COMPACT_GENERATED_SEED_LENGTH = 4
const SHOW_TESTING_SOLVE = import.meta.env.DEV && ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)

export class GamePage extends Component<GamePageProps, GamePageState> {
  public state: GamePageState = { controller: null, view: null, priorStatistics: null, showPriorResult: false, showResetConfirmation: false, backPath: '/catalog/entry/1', generated: false, nextPuzzleCode: null, nextPracticePage: null, shareStatus: null, error: null }
  private readonly duration = new DurationFormatter()
  private readonly techniqueRegistry = new TechniqueRegistry()
  private unsubscribe: (() => void) | null = null
  private loadAbortController: AbortController | null = null

  public componentDidMount(): void {
    document.addEventListener('click', this.handleOutsideClick)
    document.addEventListener('keydown', this.handleKeyDown)
    void this.load()
  }
  public componentDidUpdate(previousProps: GamePageProps): void {
    if (
      previousProps.code !== this.props.code ||
      previousProps.practiceTechniqueId !== this.props.practiceTechniqueId
    ) void this.reloadForCodeChange()
  }
  public componentWillUnmount(): void {
    this.loadAbortController?.abort()
    this.unsubscribe?.()
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    document.removeEventListener('click', this.handleOutsideClick)
    document.removeEventListener('keydown', this.handleKeyDown)
    this.state.controller?.setActive(false)
    void this.state.controller?.save()
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const controller = this.state.controller
    if (
      event.defaultPrevented ||
      this.state.showResetConfirmation ||
      this.state.showPriorResult ||
      controller === null
    ) return
    if (this.handleHistoryShortcut(event, controller)) return
    if (this.handleNotesShortcut(event, controller)) return
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      !/^[1-9]$/.test(event.key)
    ) return
    controller.enterDigit(Number(event.key))
  }

  private handleHistoryShortcut(event: KeyboardEvent, controller: GameController): boolean {
    if (!event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false
    const action = event.key.toLowerCase() === 'z'
      ? () => controller.undo()
      : event.key.toLowerCase() === 'r'
        ? () => controller.redo()
        : null
    if (action === null) return false
    event.preventDefault()
    action()
    return true
  }

  private handleNotesShortcut(event: KeyboardEvent, controller: GameController): boolean {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.key.toLowerCase() !== 'n'
    ) return false
    event.preventDefault()
    controller.toggleNotesMode()
    return true
  }

  public render() {
    if (this.state.error !== null) return <p role="alert">{this.state.error}</p>
    if (this.state.controller === null || this.state.view === null) return <p>Opening puzzle...</p>
    const controller = this.state.controller
    const view = this.state.view
    const compactCode = this.getCompactCode(controller.puzzle.code)
    const practiceName = this.getPracticeName(view)

    return <section className={styles.gamePage} data-game-page>
      <header className={styles.gameHeader}>
        <Link className={styles.back} onClick={(event) => { event.preventDefault(); void this.returnToCatalog(controller) }} to={this.state.backPath}><ArrowLeft size={18}/> {this.getBackLabel(view)}</Link>
        <div className={`${styles.identity} ${this.state.generated ? styles.generatedIdentity : ''}`} data-game-identity><h1 aria-label={controller.puzzle.code}><span className={styles.fullCode}>{controller.puzzle.code}</span><span aria-hidden="true" className={styles.compactCode} data-compact-code>{compactCode}</span></h1><p>{practiceName ?? controller.puzzle.metadata.difficulty}</p></div>
        <div className={styles.stats} data-game-stats><GameTimer controller={controller} isComplete={view.isComplete} resetVersion={view.resetVersion}/><span aria-label={`${view.mistakes} mistakes`}>{view.mistakes}<span className={styles.statLabel}> mistakes</span></span><span aria-label={`${view.hintsUsed} hints`}>{view.hintsUsed}<span className={styles.statLabel}> hints</span></span></div>
        <button className={styles.iconButton} onClick={() => void this.share(controller.puzzle.code)} title="Share puzzle" type="button"><Share2 size={19}/></button>
        <span aria-live="polite" className={styles.shareStatus} role="status">{this.state.shareStatus}</span>
      </header>
      {this.state.showPriorResult && this.state.priorStatistics !== null
        ? <div className={styles.completedReview} data-completed-review>
          <SudokuBoard readOnly view={view} onSelectCell={() => undefined}/>
          {this.renderPriorResult(this.state.priorStatistics)}
        </div>
        : <div className={styles.layout}>
        <div className={styles.playArea}>
          <SudokuBoard view={view} onSelectCell={(cellIndex) => controller.selectCell(cellIndex)}/>
          <div className={styles.numberPad} aria-label="Number pad" onClick={(event) => event.stopPropagation()}>{SUDOKU.digits.map((digit) => this.renderDigitButton(controller, view, digit))}</div>
          <div className={styles.noteToolbar} aria-label="Note tools">
            {this.toolButton('Notes', Pencil, view.notesMode, () => controller.toggleNotesMode(), view.isComplete, true, true)}
            {this.toolButton('Quick notes', ListChecks, false, () => controller.fillQuickNotes(), view.isComplete)}
            {this.toolButton('Undo', Undo2, false, () => controller.undo(), !view.canUndo)}
            {this.toolButton('Redo', Redo2, false, () => controller.redo(), this.disabledWhenComplete(view.isComplete, !view.canRedo))}
            {this.toolButton('Reset', RotateCcw, false, () => this.setState({ showResetConfirmation: true }))}
          </div>
        </div>
        <aside>
          {this.renderPracticePanel(view, practiceName)}
          <div className={styles.toolbars}>
            {this.renderSolveActions(controller, view)}
          </div>
          {this.renderDiscoveryIfOpen(controller, view)}
          {view.hint !== null && this.renderHint(controller, view)}
          {this.renderCompletionIfComplete(controller, view, practiceName)}
        </aside>
      </div>}
      {this.state.showResetConfirmation && this.renderResetDialog(controller, view)}
    </section>
  }

  private getPracticeName(view: GameViewModel): string | null {
    if (view.practice === null) return null
    return this.techniqueRegistry.get(view.practice.techniqueId).name
  }

  private getBackLabel(view: GameViewModel): string {
    if (view.practice !== null) return 'Practice'
    return this.state.generated ? 'Generated' : 'Puzzles'
  }

  private renderPracticePanel(view: GameViewModel, practiceName: string | null) {
    if (view.practice === null || view.practice.completed || practiceName === null) return null
    return <section className={styles.practicePanel} data-practice-exercise>
      <p>Technique practice</p>
      <h2>{practiceName}</h2>
      <span>The board is ready for the next {practiceName}.</span>
    </section>
  }

  private renderCompletionIfComplete(
    controller: GameController,
    view: GameViewModel,
    practiceName: string | null,
  ) {
    return view.isComplete
      ? this.renderCompletionPanel(controller, view, practiceName)
      : null
  }

  private renderSolveActions(controller: GameController, view: GameViewModel) {
    const showTestingSolve = SHOW_TESTING_SOLVE && view.practice === null
    return <div aria-label="Solve actions" className={showTestingSolve ? `${styles.toolbar} ${styles.testingToolbar}` : styles.toolbar} role="group">
      {this.toolButton('Check', ListChecks, view.checkAnswers, () => controller.toggleAnswerChecking(), view.isComplete, false, true)}
      {this.toolButton('Clear', Eraser, false, () => controller.clearSelectedCell(), this.disabledWhenComplete(view.isComplete, !view.canClear))}
      {this.toolButton('Detailed hint', Lightbulb, view.hint !== null, () => controller.toggleHint(), view.isComplete, false, true)}
      {this.toolButton('Discovery', SlidersHorizontal, view.discovery.panelOpen, () => controller.toggleDiscoveryPanel(), view.isComplete, true, true)}
      {showTestingSolve && this.toolButton('Solve', WandSparkles, false, () => controller.solveForTesting(), view.isComplete)}
    </div>
  }

  private renderCompletionPanel(
    controller: GameController,
    view: GameViewModel,
    practiceName: string | null,
  ) {
    const className = view.completionCelebration
      ? `${styles.completePanel} ${styles.completionPanel}`
      : styles.completePanel
    if (view.practice?.completed && practiceName !== null) {
      return <div className={className} data-completion-panel data-practice-complete>
        <h2>Technique complete</h2>
        <p>{practiceName} applied successfully in {this.duration.format(controller.getElapsedTimeMs())}.</p>
        {this.renderNextPuzzleButton(true)}
      </div>
    }
    return <div className={className} data-completion-panel>
      <h2>Puzzle complete</h2>
      <p>Finished in {this.duration.format(controller.getElapsedTimeMs())} with {view.mistakes} mistakes and {view.hintsUsed} hints.</p>
      {this.renderNextPuzzleButton(false)}
    </div>
  }

  private toolButton(label: string, Icon: LucideIcon, active: boolean, action: () => void, disabled = false, preserveSelection = false, toggle = false) {
    return <button aria-pressed={toggle ? active : undefined} className={active ? styles.toolButtonActive : styles.toolButton} disabled={disabled} onClick={(event) => { if (preserveSelection) event.stopPropagation(); action() }} type="button"><Icon size={18}/><span>{label}</span></button>
  }

  private disabledWhenComplete(isComplete: boolean, otherwiseDisabled: boolean): boolean {
    return isComplete || otherwiseDisabled
  }

  private renderDigitButton(controller: GameController, view: GameViewModel, digit: number) {
    const remaining = view.remainingByDigit[digit]
    const isComplete = remaining === 0
    const isActive = view.selectedDigit === digit
    const className = isActive
      ? styles.digitButtonActive
      : isComplete
        ? styles.digitButtonComplete
        : styles.digitButton
    return <button aria-label={isComplete ? `${digit}, complete` : `${digit}, ${remaining} remaining`} aria-pressed={isActive} className={className} data-complete={isComplete} data-digit={digit} data-remaining={remaining} disabled={view.isComplete} key={digit} onClick={() => controller.enterDigit(digit)} type="button"><span className={styles.digitValue}>{digit}</span>{view.showRemainingDigitCounts && <span className={styles.digitRemaining} data-digit-remaining-label>{isComplete ? 'done' : `${remaining} left`}</span>}</button>
  }

  private renderHint(controller: GameController, view: GameViewModel) {
    const hint = view.hint!
    if (!view.hintRevealed) {
      return <div className={styles.hintPanel} data-hint-overview data-hint-panel>
        <h2 data-hint-technique>{hint.technique}</h2>
        <p className={styles.hintInsightSummary} data-hint-summary>{hint.details.strategy.summary}</p>
        <p data-hint-explanation><strong>Rule:</strong> {hint.details.strategy.rule}</p>
        {hint.details.strategy.lessonNumber !== null && hint.techniqueId !== null && <Link
          className={styles.hintLessonLink}
          to={`/lessons/${hint.techniqueId}`}
        >
          Lesson {hint.details.strategy.lessonNumber} · {hint.details.strategy.difficulty}
        </Link>}
        <div className={styles.hintActions}>
          <button className={styles.applyButton} onClick={() => controller.showHint()} type="button">Show hint</button>
          <button className={styles.toolButton} onClick={() => controller.dismissHint()} type="button">Close</button>
        </div>
      </div>
    }
    const actionLabel = hint.placement === null
      ? `Apply ${hint.eliminations.length} elimination${hint.eliminations.length === 1 ? '' : 's'}`
      : `Apply ${hint.placement.digit}`
    return <div className={styles.hintPanel} data-hint-panel data-hint-revealed>
      <h2 data-hint-technique>{hint.technique}</h2>
      <p data-hint-explanation>{hint.explanation}</p>
      <div className={styles.hintDetails} data-hint-details>
        <section className={styles.hintInsight} data-hint-strategy-insight>
          <div className={styles.hintInsightHeader}>
            <h3>Why this works</h3>
            {hint.details.strategy.lessonNumber !== null && hint.techniqueId !== null && <Link
              className={styles.hintLessonLink}
              to={`/lessons/${hint.techniqueId}`}
            >
              Lesson {hint.details.strategy.lessonNumber} · {hint.details.strategy.difficulty}
            </Link>}
          </div>
          <p className={styles.hintInsightSummary}>{hint.details.strategy.summary}</p>
          <p data-hint-strategy-rule><strong>Rule:</strong> {hint.details.strategy.rule}</p>
          {hint.details.strategy.uniquenessDependent && <p className={styles.uniquenessNote}>This deduction depends on the puzzle having one unique solution.</p>}
          <ul className={styles.hintEvidence}>
            {hint.details.strategy.evidence.map((item, index) =>
              <li data-hint-evidence key={`${index}:${item}`}>{item}</li>
            )}
          </ul>
        </section>
        <section className={styles.hintSection}>
          <h3>Result</h3>
          <div className={styles.hintResults}>
            {hint.details.conclusions.map((conclusion) =>
              this.renderHintConclusion(conclusion),
            )}
          </div>
        </section>
      </div>
      <div className={styles.hintActions}><button className={styles.applyButton} onClick={() => controller.applyHint()} type="button">{actionLabel}</button><button className={styles.toolButton} onClick={() => controller.dismissHint()} type="button">Close</button></div>
    </div>
  }

  private renderDiscovery(controller: GameController, view: GameViewModel) {
    const discovery = view.discovery
    const union = discovery.candidateUnion.length === 0
      ? '{}'
      : `{${discovery.candidateUnion.join(', ')}}`
    return <section className={styles.discoveryPanel} data-discovery-panel onClick={(event) => event.stopPropagation()}>
      <header className={styles.discoveryHeader}>
        <div>
          <h2>Discovery</h2>
        </div>
        <button aria-label="Close Discovery" className={styles.discoveryClose} onClick={(event) => { event.stopPropagation(); controller.toggleDiscoveryPanel() }} type="button"><X size={18}/></button>
      </header>
      <div className={styles.discoveryControls}>
        {this.discoveryButton('Strong links', Link2, discovery.strongLinksVisible, () => controller.toggleStrongLinks())}
        {this.discoveryButton('Pattern inspector', Search, discovery.inspectorActive, () => controller.togglePatternInspector())}
        {this.discoveryButton('Doubles', Pencil, view.showDoubles, () => controller.toggleDoubles())}
        {this.discoveryButton('Triples', Pencil, view.showTriples, () => controller.toggleTriples())}
        {this.discoveryButton('Candidate colors', Palette, view.candidateColorMode, () => controller.toggleCandidateColorMode())}
      </div>
      {view.candidateColorMode && <div aria-label="Candidate color palette" className={styles.candidateColorPalette} role="group">
        {CANDIDATE_COLORS.map((color) => this.candidateColorSwatch(controller, view, color))}
        <button aria-label="Clear candidate colors" className={styles.clearCandidateColors} disabled={view.candidateColorMarks.length === 0} onClick={() => controller.clearCandidateColors()} title="Clear candidate colors" type="button"><Trash2 size={17}/></button>
      </div>}
      <div className={styles.discoveryMetrics} aria-live="polite">
        <span data-discovery-inspected-count={discovery.inspectorCells.size}><strong>{discovery.inspectorCells.size}</strong> inspected</span>
        <span data-discovery-union={union}><strong>{union}</strong> union</span>
        <span data-discovery-common-count={discovery.commonVisibilityCells.size}><strong>{discovery.commonVisibilityCells.size}</strong> shared peers</span>
      </div>
      {discovery.inspectorCells.size > 0 && <button className={styles.discoveryClear} onClick={(event) => { event.stopPropagation(); controller.clearPatternInspector() }} type="button">Clear inspected cells</button>}
    </section>
  }

  private renderDiscoveryIfOpen(controller: GameController, view: GameViewModel) {
    return view.discovery.panelOpen && !view.isComplete
      ? this.renderDiscovery(controller, view)
      : null
  }

  private discoveryButton(
    label: string,
    Icon: LucideIcon,
    active: boolean,
    action: () => void,
  ) {
    return <button aria-pressed={active} className={active ? styles.discoveryButtonActive : styles.discoveryButton} onClick={(event) => { event.stopPropagation(); action() }} type="button"><Icon size={17}/><span>{label}</span></button>
  }

  private candidateColorSwatch(
    controller: GameController,
    view: GameViewModel,
    color: CandidateColor,
  ) {
    const selected = view.selectedCandidateColor === color
    const label = `${color[0].toUpperCase()}${color.slice(1)} candidate color`
    return <button
      aria-label={label}
      aria-pressed={selected}
      className={`${styles.candidateColorSwatch} ${styles[`candidateColorSwatch${color[0].toUpperCase()}${color.slice(1)}`]}`}
      data-candidate-color-swatch={color}
      key={color}
      onClick={() => controller.selectCandidateColor(color)}
      title={label}
      type="button"
    />
  }

  private renderHintConclusion(conclusion: HintConclusionDetail) {
    const action = conclusion.action === 'eliminate'
      ? `Remove ${conclusion.digits.join(', ')}`
      : conclusion.action === 'correct'
        ? `Correct to ${conclusion.valueAfter}`
        : `Place ${conclusion.valueAfter}`
    return <div className={styles.hintResult} data-hint-conclusion-detail={conclusion.coordinate} key={`${conclusion.cellIndex}:${conclusion.action}`}>
      <strong>{action}</strong>
      <span>{conclusion.coordinate} {this.cellState(conclusion.valueBefore, conclusion.candidatesBefore)} -&gt; {this.cellState(conclusion.valueAfter, conclusion.candidatesAfter)}</span>
    </div>
  }

  private cellState(value: number, candidates: readonly number[]): string {
    return value === SUDOKU.emptyCell ? `{${candidates.join(', ')}}` : String(value)
  }

  private renderPriorResult(statistics: PuzzleStatistics) {
    return <section className={styles.completePanel}><h1>Puzzle solved</h1><p>Best time: {this.duration.format(statistics.bestActiveTimeMs)}</p><p>Latest time: {this.duration.format(statistics.latestResult.activeTimeMs)}</p><p>{statistics.completionCount} completions</p><div className={styles.completionActions}><button className={styles.toolButton} onClick={() => this.startReplay()} type="button">Replay</button>{this.renderNextPuzzleButton()}</div></section>
  }

  private renderNextPuzzleButton(practice = false) {
    return this.state.nextPuzzleCode === null
      ? null
      : <button className={styles.applyButton} onClick={() => void this.playNextPuzzle()} type="button">{practice ? 'Next practice puzzle' : 'Play next puzzle'} <ArrowRight size={17}/></button>
  }

  private renderResetDialog(controller: GameController, view: GameViewModel) {
    return <div className={styles.dialogBackdrop} onClick={() => this.setState({ showResetConfirmation: false })}>
      <div aria-labelledby="reset-dialog-title" aria-modal="true" className={styles.confirmationDialog} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === 'Escape') this.setState({ showResetConfirmation: false }) }} role="dialog">
        <h2 id="reset-dialog-title">Reset this puzzle?</h2>
        <p>{view.practice === null
          ? 'All entries, notes, hints, mistakes, and elapsed time for this attempt will be cleared. Completion history stays.'
          : 'The prepared technique exercise will return to its starting position.'}</p>
        <div className={styles.dialogActions}>
          <button autoFocus className={styles.toolButton} onClick={() => this.setState({ showResetConfirmation: false })} type="button">Cancel</button>
          <button className={styles.resetButton} onClick={() => void this.confirmReset(controller)} type="button">Reset puzzle</button>
        </div>
      </div>
    </div>
  }

  private async confirmReset(controller: GameController): Promise<void> {
    await controller.reset()
    this.setState({ showResetConfirmation: false })
  }

  private async load(forceReplay = false): Promise<void> {
    this.loadAbortController?.abort()
    const abortController = new AbortController()
    this.loadAbortController = abortController
    try {
      const resolved = await this.props.services.puzzles.resolve(this.props.code, abortController.signal)
      if (this.props.practiceTechniqueId === null) {
        await this.loadStandardPuzzle(resolved, forceReplay)
      } else {
        await this.loadPracticePuzzle(resolved, this.props.practiceTechniqueId)
      }
    } catch (error) {
      this.handleLoadError(error)
    } finally {
      if (this.loadAbortController === abortController) this.loadAbortController = null
    }
  }

  private async loadStandardPuzzle(
    resolved: ResolvedPuzzle,
    forceReplay: boolean,
  ): Promise<void> {
    const puzzle = resolved.puzzle
    const persistenceId = `${resolved.catalogId}:${puzzle.code}`
    const [attempt, statistics] = await Promise.all([
      this.props.services.progress.getAttempt(persistenceId),
      this.props.services.progress.getStatistics(persistenceId),
    ])
    const showPriorResult = !forceReplay && attempt === undefined && statistics !== undefined
    const savedAttempt = showPriorResult
      ? this.createCompletedAttempt(
          resolved.catalogId,
          puzzle.code,
          puzzle.solution.getValues(),
          statistics,
        )
      : forceReplay ? undefined : attempt
    const controller = await this.createStandardController(
      resolved,
      savedAttempt,
      attempt !== undefined && savedAttempt === attempt,
    )
    this.activateController(controller, {
      priorStatistics: statistics ?? null,
      showPriorResult,
      backPath: resolved.backPath,
      generated: resolved.generated,
      nextPuzzleCode: resolved.nextPuzzleCode,
      nextPracticePage: null,
    })
  }

  private async createStandardController(
    resolved: ResolvedPuzzle,
    savedAttempt: SavedAttempt | undefined,
    recoverInvalidAttempt: boolean,
  ): Promise<GameController> {
    try {
      return this.createController(resolved, savedAttempt)
    } catch (error) {
      if (!recoverInvalidAttempt) throw error
      await this.props.services.progress.deleteAttempt(
        `${resolved.catalogId}:${resolved.puzzle.code}`,
      )
      return this.createController(resolved)
    }
  }

  private createController(
    resolved: ResolvedPuzzle,
    savedAttempt?: SavedAttempt,
  ): GameController {
    return new GameController(
      resolved.puzzle,
      resolved.catalogId,
      this.props.services.progress,
      savedAttempt,
      this.props.services.settings.get(),
    )
  }

  private async loadPracticePuzzle(
    resolved: ResolvedPuzzle,
    techniqueId: TechniqueId,
  ): Promise<void> {
    const practice = this.props.services.practicePreparation.prepare(
      resolved.puzzle,
      techniqueId,
    )
    const navigation = await this.getPracticeNavigation(techniqueId, resolved.puzzle.code)
    const controller = new GameController(
      resolved.puzzle,
      resolved.catalogId,
      this.props.services.progress,
      undefined,
      this.props.services.settings.get(),
      undefined,
      practice,
    )
    this.activateController(controller, {
      priorStatistics: null,
      showPriorResult: false,
      backPath: `/practice/${techniqueId}/${this.props.practicePage}`,
      generated: false,
      nextPuzzleCode: navigation.nextPuzzleCode,
      nextPracticePage: navigation.nextPracticePage,
    })
  }

  private activateController(controller: GameController, state: LoadedGameState): void {
    this.unsubscribe = controller.subscribe(() => this.setState({ view: controller.getViewModel() }))
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    this.setState({ controller, view: controller.getViewModel(), ...state })
  }

  private handleLoadError(error: unknown): void {
    if (error instanceof DOMException && error.name === 'AbortError') return
    this.setState({ error: error instanceof Error ? error.message : 'Unable to load this puzzle.' })
  }

  private createCompletedAttempt(
    catalogId: string,
    puzzleCode: string,
    values: readonly number[],
    statistics: PuzzleStatistics,
  ): SavedAttempt {
    return {
      id: `${catalogId}:${puzzleCode}`,
      catalogId,
      puzzleCode,
      values,
      notes: Array.from({ length: SUDOKU.cellCount }, () => []),
      candidateEliminations: [],
      mistakes: statistics.latestResult.mistakes,
      hintsUsed: statistics.latestResult.hintsUsed,
      completionRecorded: true,
      viewedHintKeys: [],
      undoStack: [],
      redoStack: [],
      activeTimeMs: statistics.latestResult.activeTimeMs,
      startedAt: statistics.latestResult.completedAt - statistics.latestResult.activeTimeMs,
      lastPlayedAt: statistics.lastPlayedAt,
    }
  }

  private async getPracticeNavigation(techniqueId: TechniqueId, puzzleCode: string) {
    const index = await this.props.services.catalog.getPracticeIndex()
    const codes = index.puzzlesByTechnique[techniqueId] ?? []
    const currentIndex = codes.indexOf(puzzleCode)
    if (currentIndex < 0) {
      throw new Error(`${puzzleCode} is not curated for ${techniqueId}.`)
    }
    const nextIndex = currentIndex + 1
    return {
      nextPuzzleCode: codes[nextIndex] ?? null,
      nextPracticePage: codes[nextIndex] === undefined
        ? null
        : Math.floor(nextIndex / CATALOG.puzzlesPerPage) + 1,
    }
  }

  private getCompactCode(code: string): string {
    if (!this.state.generated) return code.replace(/^([A-Z])-0+/, '$1-')
    const [version, difficulty, seed] = code.split('-')
    return `${version}-${difficulty}-${seed.slice(-COMPACT_GENERATED_SEED_LENGTH)}`
  }

  private async returnToCatalog(controller: GameController): Promise<void> {
    controller.setActive(false)
    await controller.save()
    this.props.navigate(this.state.backPath)
  }

  private async playNextPuzzle(): Promise<void> {
    const nextPuzzleCode = this.state.nextPuzzleCode
    if (nextPuzzleCode === null) return
    this.state.controller?.setActive(false)
    await this.state.controller?.save()
    const route = this.props.practiceTechniqueId === null
      ? `/play/${nextPuzzleCode}`
      : `/play/${nextPuzzleCode}/practice/${this.props.practiceTechniqueId}/${this.state.nextPracticePage ?? 1}`
    this.props.navigate(route)
  }

  private async reloadForCodeChange(): Promise<void> {
    this.loadAbortController?.abort()
    this.state.controller?.setActive(false)
    await this.state.controller?.save()
    this.unsubscribe?.()
    this.unsubscribe = null
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.setState({
      controller: null,
      view: null,
      priorStatistics: null,
      showPriorResult: false,
      showResetConfirmation: false,
      nextPuzzleCode: null,
      nextPracticePage: null,
      shareStatus: null,
      error: null,
    }, () => void this.load())
  }

  private async share(code: string): Promise<void> {
    try {
      const result = await this.props.services.sharing.share(code)
      this.setState({ shareStatus: result === 'copied' ? 'Puzzle code and link copied.' : result === 'shared' ? 'Puzzle shared.' : null })
    } catch {
      this.setState({ shareStatus: 'Unable to share this puzzle.' })
    }
  }

  private startReplay(): void {
    this.state.controller?.setActive(false)
    this.unsubscribe?.()
    this.unsubscribe = null
    void this.load(true)
  }

  private readonly handleVisibilityChange = (): void => {
    this.state.controller?.setActive(document.visibilityState === 'visible')
  }

  private readonly handleOutsideClick = (): void => {
    this.state.controller?.clearSelection()
  }
}