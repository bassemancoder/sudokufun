import { Component } from 'react'
import { Link } from 'react-router-dom'
import { CATALOG, DIFFICULTIES, DIFFICULTY_PREFIX, type Difficulty } from '../../constants'
import type { AppServices } from '../../application/AppServices'
import { DurationFormatter } from '../../application/DurationFormatter'
import type { CatalogManifest } from '../../data/catalogSchemas'
import type { PuzzleStatistics } from '../../data/progressModels'
import styles from './CatalogPage.module.css'

interface CatalogPageProps {
  readonly services: AppServices
  readonly difficulty: Difficulty
  readonly page: number
}

interface CatalogPageState {
  readonly manifest: CatalogManifest | null
  readonly statisticsByCode: ReadonlyMap<string, PuzzleStatistics>
  readonly inProgressCodes: ReadonlySet<string>
  readonly hideSolvedPuzzles: boolean
  readonly error: string | null
}

export class CatalogPage extends Component<CatalogPageProps, CatalogPageState> {
  public state: CatalogPageState = {
    manifest: null,
    statisticsByCode: new Map(),
    inProgressCodes: new Set(),
    hideSolvedPuzzles: this.props.services.settings.get().hideSolvedPuzzles,
    error: null,
  }

  private readonly durationFormatter = new DurationFormatter()

  public componentDidMount(): void { void this.load() }
  public componentDidUpdate(
    previousProps: CatalogPageProps,
    previousState: CatalogPageState,
  ): void {
    if (previousProps.difficulty !== this.props.difficulty) void this.load()
    if (
      previousProps.difficulty !== this.props.difficulty ||
      previousProps.page !== this.props.page ||
      previousState.manifest !== this.state.manifest ||
      previousState.statisticsByCode !== this.state.statisticsByCode ||
      previousState.hideSolvedPuzzles !== this.state.hideSolvedPuzzles
    ) this.rememberCatalogLocation()
  }

  public render() {
    if (this.state.error !== null) return <p role="alert">{this.state.error}</p>
    if (this.state.manifest === null) return <p>Opening the puzzle book...</p>

    const count = this.state.manifest.counts[this.props.difficulty]
    const filteredPuzzleIndexes = this.getFilteredPuzzleIndexes(count)
    const pageCount = this.getPageCount(filteredPuzzleIndexes.length)
    const page = this.getEffectivePage(pageCount)
    const firstOffset = (page - 1) * CATALOG.puzzlesPerPage
    const visiblePuzzleIndexes = filteredPuzzleIndexes.slice(
      firstOffset,
      firstOffset + CATALOG.puzzlesPerPage,
    )

    return (
      <section>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>Your puzzle book</p>
          <h1 className={styles.title}>Choose the next grid.</h1>
          <p className={styles.subtitle}>Pick a difficulty, then a numbered puzzle. Progress stays on this device.</p>
        </div>

        <nav className={styles.difficultyPicker} aria-label="Difficulty">
          {DIFFICULTIES.map((difficulty) => (
            <Link className={difficulty === this.props.difficulty ? styles.difficultyActive : styles.difficulty} key={difficulty} to={`/catalog/${difficulty}/1`}>
              {this.formatDifficulty(difficulty)}
            </Link>
          ))}
        </nav>

        <div className={styles.sectionHeader}>
          <h2>{this.formatDifficulty(this.props.difficulty)} puzzles</h2>
          <label className={styles.filterToggle}>
            <span>Hide solved</span>
            <input
              checked={this.state.hideSolvedPuzzles}
              onChange={(event) => this.setHideSolvedPuzzles(event.target.checked)}
              type="checkbox"
            />
          </label>
        </div>

        {this.renderPagination(page, pageCount, 'top')}

        <div className={styles.puzzleGrid} aria-label="Puzzle numbers">
          {visiblePuzzleIndexes.map((puzzleIndex) => {
            const code = this.formatCode(this.props.difficulty, puzzleIndex)
            const statistics = this.state.statisticsByCode.get(code)
            const completionTime = statistics === undefined
              ? undefined
              : this.durationFormatter.format(statistics.bestActiveTimeMs)
            const state = this.getPuzzleState(code)
            return <Link className={this.getPuzzleClass(state)} data-completion-time={completionTime} data-puzzle-code={code} data-puzzle-state={state} key={code} to={`/play/${code}`}><span className={styles.puzzleNumber}>{puzzleIndex}</span>{completionTime !== undefined && <span className={styles.puzzleTime}>{completionTime}</span>}</Link>
          })}
        </div>
        {visiblePuzzleIndexes.length === 0 && <p className={styles.filteredEmpty}>All puzzles on this page are solved.</p>}

        {this.renderPagination(page, pageCount, 'bottom')}
      </section>
    )
  }

  private renderPagination(page: number, pageCount: number, position: 'top' | 'bottom') {
    const className = `${styles.pagination} ${position === 'top' ? styles.paginationTop : styles.paginationBottom}`
    return <nav className={className} aria-label={`Catalog pages ${position === 'top' ? 'above' : 'below'} puzzles`}>
      {page > 1 ? <Link className={styles.pageLink} to={`/catalog/${this.props.difficulty}/${page - 1}`}>Previous</Link> : <span className={styles.pageDisabled}>Previous</span>}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount ? <Link className={styles.pageLink} to={`/catalog/${this.props.difficulty}/${page + 1}`}>Next</Link> : <span className={styles.pageDisabled}>Next</span>}
    </nav>
  }

  private rememberCatalogLocation(): void {
    if (this.state.manifest === null) return
    const count = this.state.manifest.counts[this.props.difficulty]
    const pageCount = this.getPageCount(this.getFilteredPuzzleIndexes(count).length)
    const page = this.getEffectivePage(pageCount)
    const settings = this.props.services.settings.get()
    if (
      settings.lastCatalogDifficulty === this.props.difficulty &&
      settings.lastCatalogPage === page
    ) return
    this.props.services.settings.update({
      lastCatalogDifficulty: this.props.difficulty,
      lastCatalogPage: page,
    })
  }

  private getFilteredPuzzleIndexes(count: number): number[] {
    const allPuzzleIndexes = Array.from({ length: count }, (_, offset) => offset + 1)
    return this.state.hideSolvedPuzzles
      ? allPuzzleIndexes.filter((puzzleIndex) =>
        !this.state.statisticsByCode.has(this.formatCode(this.props.difficulty, puzzleIndex)),
      )
      : allPuzzleIndexes
  }

  private getPageCount(puzzleCount: number): number {
    return Math.max(1, Math.ceil(puzzleCount / CATALOG.puzzlesPerPage))
  }

  private getEffectivePage(pageCount: number): number {
    return Math.min(Math.max(this.props.page, 1), pageCount)
  }

  private async load(): Promise<void> {
    try {
      const manifest = await this.props.services.catalog.getManifest()
      const [statistics, attempts] = await Promise.all([
        this.props.services.progress.getStatisticsForCatalog(manifest.catalogId),
        this.props.services.progress.getAttemptsForCatalog(manifest.catalogId),
      ])
      this.setState({ manifest, statisticsByCode: new Map(statistics.map((record) => [record.puzzleCode, record])), inProgressCodes: new Set(attempts.map((record) => record.puzzleCode)), error: null })
    } catch (error) {
      this.setState({ error: error instanceof Error ? error.message : 'Unable to load the catalog.' })
    }
  }

  private setHideSolvedPuzzles(hideSolvedPuzzles: boolean): void {
    this.props.services.settings.update({ hideSolvedPuzzles })
    this.setState({ hideSolvedPuzzles })
  }

  private getPuzzleClass(state: 'new' | 'in-progress' | 'solved'): string {
    if (state === 'in-progress') return styles.puzzleProgress
    if (state === 'solved') return styles.puzzleSolved
    return styles.puzzle
  }

  private getPuzzleState(code: string): 'new' | 'in-progress' | 'solved' {
    if (this.state.inProgressCodes.has(code)) return 'in-progress'
    if (this.state.statisticsByCode.has(code)) return 'solved'
    return 'new'
  }

  private formatCode(difficulty: Difficulty, index: number): string {
    return `${DIFFICULTY_PREFIX[difficulty]}-${String(index).padStart(5, '0')}`
  }

  private formatDifficulty(difficulty: Difficulty): string {
    return difficulty[0].toUpperCase() + difficulty.slice(1)
  }
}