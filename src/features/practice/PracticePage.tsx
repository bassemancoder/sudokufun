import { Component } from 'react'
import { BookOpen, ChevronRight } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import type { AppServices } from '../../application/AppServices'
import { DurationFormatter } from '../../application/DurationFormatter'
import { PuzzleCode } from '../../application/PuzzleCode'
import { CATALOG, DIFFICULTY_RANK } from '../../constants'
import type { PracticeIndex } from '../../data/catalogSchemas'
import type { PuzzleStatistics } from '../../data/progressModels'
import {
  TechniqueRegistry,
  type LessonSection,
  type TechniqueDefinition,
  type TechniqueId,
} from '@sudokufun/core/logic'
import styles from './PracticePage.module.css'

interface PracticePageProps {
  readonly services: AppServices
  readonly techniqueId: TechniqueId | null
  readonly page: number
}

interface PracticePageState {
  readonly index: PracticeIndex | null
  readonly statisticsByCode: ReadonlyMap<string, PuzzleStatistics>
  readonly inProgressCodes: ReadonlySet<string>
  readonly hideSolvedPuzzles: boolean
  readonly error: string | null
}

const SECTIONS: readonly (readonly [LessonSection, string])[] = [
  ['basic', 'Basic Methods'],
  ['intermediate', 'Intermediate Methods'],
  ['advanced', 'Advanced Methods'],
  ['expert', 'Expert Methods'],
  ['master', 'Master Methods'],
]

export class PracticePage extends Component<PracticePageProps, PracticePageState> {
  public state: PracticePageState = {
    index: null,
    statisticsByCode: new Map(),
    inProgressCodes: new Set(),
    hideSolvedPuzzles: this.props.services.settings.get().hideSolvedPuzzles,
    error: null,
  }

  private readonly durationFormatter = new DurationFormatter()
  private readonly techniqueRegistry = new TechniqueRegistry()

  public componentDidMount(): void { void this.load() }

  public render() {
    if (this.state.error !== null) return <p role="alert">{this.state.error}</p>
    if (this.state.index === null) return <p>Opening technique practice...</p>

    const availableTechniques = this.techniqueRegistry.getAll().filter((technique) =>
      (this.state.index?.puzzlesByTechnique[technique.id]?.length ?? 0) > 0,
    )
    const selectedTechnique = availableTechniques.find(
      (technique) => technique.id === this.props.techniqueId,
    ) ?? null
    if (this.props.techniqueId !== null && selectedTechnique === null) {
      return <Navigate replace to="/practice"/>
    }

    const filteredCodes = selectedTechnique === null
      ? []
      : this.getFilteredCodes(selectedTechnique.id)
    const pageCount = Math.max(1, Math.ceil(filteredCodes.length / CATALOG.puzzlesPerPage))
    const page = Math.min(Math.max(this.props.page, 1), pageCount)
    if (selectedTechnique !== null && page !== this.props.page) {
      return <Navigate replace to={`/practice/${selectedTechnique.id}/${page}`}/>
    }
    const firstOffset = (page - 1) * CATALOG.puzzlesPerPage
    const visibleCodes = filteredCodes.slice(firstOffset, firstOffset + CATALOG.puzzlesPerPage)

    return <section className={styles.page} data-practice-page>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Technique practice</p>
        <h1>Practice</h1>
        <p>Choose a logical method, then work through puzzles curated around it.</p>
      </header>

      <div className={styles.techniqueSections}>
        {SECTIONS.map(([section, title]) => this.renderSection(
          section,
          title,
          availableTechniques,
        ))}
      </div>

      {selectedTechnique === null
        ? <p className={styles.emptyState}>Select a technique to see its practice puzzles.</p>
        : this.renderResults(selectedTechnique, visibleCodes, page, pageCount)}
    </section>
  }

  private renderSection(
    section: LessonSection,
    title: string,
    availableTechniques: readonly TechniqueDefinition[],
  ) {
    const techniques = availableTechniques.filter((technique) => technique.section === section)
    if (techniques.length === 0) return null
    return <section className={styles.techniqueSection} key={section}>
      <h2>{title}</h2>
      <div className={styles.techniqueList}>
        {techniques.map((technique) => this.renderTechnique(technique))}
      </div>
    </section>
  }

  private renderTechnique(technique: TechniqueDefinition) {
    const count = this.state.index?.puzzlesByTechnique[technique.id]?.length ?? 0
    const selected = technique.id === this.props.techniqueId
    return <Link
      aria-current={selected ? 'page' : undefined}
      className={selected ? styles.techniqueActive : styles.technique}
      data-technique-id={technique.id}
      key={technique.id}
      to={`/practice/${technique.id}/1`}
    >
      <span className={styles.lessonNumber}>
        {String(technique.lessonNumber).padStart(2, '0')}
      </span>
      <span className={styles.techniqueName}>
        <strong>{technique.name}</strong>
        <small>{count} puzzles</small>
      </span>
      <ChevronRight aria-hidden="true" size={18}/>
    </Link>
  }

  private renderResults(
    technique: TechniqueDefinition,
    visibleCodes: readonly string[],
    page: number,
    pageCount: number,
  ) {
    const total = this.state.index?.puzzlesByTechnique[technique.id]?.length ?? 0
    return <section className={styles.results}>
      <div className={styles.sectionHeader}>
        <div>
          <p className={styles.resultEyebrow}>Selected technique</p>
          <h2>{technique.name}</h2>
          <p>{total} curated puzzles</p>
        </div>
        <div className={styles.resultActions}>
          <Link className={styles.lessonLink} to={`/lessons/${technique.id}`}>
            <BookOpen size={17}/> View lesson
          </Link>
          <label className={styles.filterToggle}>
            <span>Hide solved</span>
            <input
              checked={this.state.hideSolvedPuzzles}
              onChange={(event) => this.setHideSolvedPuzzles(event.target.checked)}
              type="checkbox"
            />
          </label>
        </div>
      </div>

      <div className={styles.puzzleGrid} aria-label={`${technique.name} practice puzzles`}>
        {visibleCodes.map((code) => this.renderPuzzle(code, technique.id, page))}
      </div>
      {visibleCodes.length === 0 && <p className={styles.emptyState}>
        All puzzles for this technique are solved.
      </p>}

      <nav className={styles.pagination} aria-label="Practice pages">
        {page > 1
          ? <Link className={styles.pageLink} to={`/practice/${technique.id}/${page - 1}`}>Previous</Link>
          : <span className={styles.pageDisabled}>Previous</span>}
        <span>Page {page} of {pageCount}</span>
        {page < pageCount
          ? <Link className={styles.pageLink} to={`/practice/${technique.id}/${page + 1}`}>Next</Link>
          : <span className={styles.pageDisabled}>Next</span>}
      </nav>
    </section>
  }

  private renderPuzzle(code: string, techniqueId: TechniqueId, page: number) {
    const statistics = this.state.statisticsByCode.get(code)
    const completionTime = statistics === undefined
      ? undefined
      : this.durationFormatter.format(statistics.bestActiveTimeMs)
    const state = this.getPuzzleState(code)
    return <Link
      className={this.getPuzzleClass(state)}
      data-completion-time={completionTime}
      data-puzzle-code={code}
      data-puzzle-state={state}
      key={code}
      to={`/play/${code}/practice/${techniqueId}/${page}`}
    >
      <span className={styles.puzzleCode}>{code}</span>
      {completionTime !== undefined && <span className={styles.puzzleTime}>{completionTime}</span>}
    </Link>
  }

  private async load(): Promise<void> {
    try {
      const index = await this.props.services.catalog.getPracticeIndex()
      const manifest = await this.props.services.catalog.getManifest()
      const [statistics, attempts] = await Promise.all([
        this.props.services.progress.getStatisticsForCatalog(manifest.catalogId),
        this.props.services.progress.getAttemptsForCatalog(manifest.catalogId),
      ])
      this.setState({
        index,
        statisticsByCode: new Map(statistics.map((record) => [record.puzzleCode, record])),
        inProgressCodes: new Set(attempts.map((record) => record.puzzleCode)),
        error: null,
      })
    } catch (error) {
      this.setState({
        error: error instanceof Error ? error.message : 'Unable to load technique practice.',
      })
    }
  }

  private getFilteredCodes(techniqueId: TechniqueId): string[] {
    const codes = [...(this.state.index?.puzzlesByTechnique[techniqueId] ?? [])]
      .sort((first, second) => this.comparePuzzleCodes(first, second))
    return this.state.hideSolvedPuzzles
      ? codes.filter((code) => !this.state.statisticsByCode.has(code))
      : codes
  }

  private comparePuzzleCodes(first: string, second: string): number {
    const firstSolved = this.state.statisticsByCode.has(first)
    const secondSolved = this.state.statisticsByCode.has(second)
    if (firstSolved !== secondSolved) return firstSolved ? 1 : -1
    const firstCode = PuzzleCode.parse(first)
    const secondCode = PuzzleCode.parse(second)
    return DIFFICULTY_RANK[firstCode.difficulty] - DIFFICULTY_RANK[secondCode.difficulty] ||
      firstCode.index - secondCode.index
  }

  private setHideSolvedPuzzles(hideSolvedPuzzles: boolean): void {
    this.props.services.settings.update({ hideSolvedPuzzles })
    this.setState({ hideSolvedPuzzles })
  }

  private getPuzzleState(code: string): 'new' | 'in-progress' | 'solved' {
    if (this.state.inProgressCodes.has(code)) return 'in-progress'
    if (this.state.statisticsByCode.has(code)) return 'solved'
    return 'new'
  }

  private getPuzzleClass(state: 'new' | 'in-progress' | 'solved'): string {
    if (state === 'in-progress') return styles.puzzleProgress
    if (state === 'solved') return styles.puzzleSolved
    return styles.puzzle
  }
}
