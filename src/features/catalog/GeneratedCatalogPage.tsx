import { Component } from 'react'
import { BookOpen, WandSparkles } from 'lucide-react'
import { Link, type NavigateFunction } from 'react-router-dom'
import type { AppServices } from '../../application/AppServices'
import { DurationFormatter } from '../../application/DurationFormatter'
import { GENERATED, type Difficulty } from '../../constants'
import type { GeneratedPuzzleRecord } from '../../data/generatedPuzzleModels'
import type { PuzzleStatistics } from '../../data/progressModels'
import { GeneratePuzzleDialog } from './GeneratePuzzleDialog'
import styles from './GeneratedCatalogPage.module.css'

interface GeneratedCatalogPageProps {
  readonly services: AppServices
  readonly navigate: NavigateFunction
}

interface GeneratedCatalogPageState {
  readonly records: readonly GeneratedPuzzleRecord[] | null
  readonly statisticsByCode: ReadonlyMap<string, PuzzleStatistics>
  readonly inProgressCodes: ReadonlySet<string>
  readonly showGenerateDialog: boolean
  readonly error: string | null
}

export class GeneratedCatalogPage extends Component<
  GeneratedCatalogPageProps,
  GeneratedCatalogPageState
> {
  public state: GeneratedCatalogPageState = {
    records: null,
    statisticsByCode: new Map(),
    inProgressCodes: new Set(),
    showGenerateDialog: false,
    error: null,
  }

  private readonly durationFormatter = new DurationFormatter()
  private readonly dateFormatter = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  public componentDidMount(): void {
    void this.load()
  }

  public render() {
    if (this.state.error !== null) return <p role="alert">{this.state.error}</p>
    if (this.state.records === null) return <p>Opening your generated puzzles...</p>

    return <section>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>On this device</p>
        <h1>My Generated</h1>
        <p>Fresh grids you created, with progress saved locally.</p>
        <div className={styles.actions}>
          <button className={styles.generateButton} onClick={() => this.setState({ showGenerateDialog: true })} type="button"><WandSparkles size={18}/> Generate</button>
          <Link className={styles.catalogLink} to="/catalog/entry/1"><BookOpen size={18}/> Puzzle book</Link>
        </div>
      </div>

      {this.state.records.length === 0
        ? <div className={styles.empty}><h2>No generated puzzles yet</h2><button className={styles.generateButton} onClick={() => this.setState({ showGenerateDialog: true })} type="button"><WandSparkles size={18}/> Generate your first</button></div>
        : <div aria-label="Generated puzzles" className={styles.puzzleList}>
          {this.state.records.map((record) => this.renderPuzzle(record))}
        </div>}

      {this.state.showGenerateDialog && <GeneratePuzzleDialog
        defaultDifficulty="medium"
        generation={this.props.services.generation}
        navigate={this.props.navigate}
        onClose={() => this.setState({ showGenerateDialog: false })}
      />}
    </section>
  }

  private renderPuzzle(record: GeneratedPuzzleRecord) {
    const statistics = this.state.statisticsByCode.get(record.code)
    const completionTime = statistics === undefined
      ? undefined
      : this.durationFormatter.format(statistics.bestActiveTimeMs)
    return <Link
      className={this.getPuzzleClass(record.code)}
      data-puzzle-code={record.code}
      key={record.code}
      to={`/play/${record.code}`}
    >
      <span className={styles.code}>{record.code}</span>
      <span className={styles.details}>{this.formatDifficulty(record.difficulty)} | {this.dateFormatter.format(record.createdAt)}</span>
      <span className={styles.status}>{completionTime ?? (this.state.inProgressCodes.has(record.code) ? 'In progress' : 'Not started')}</span>
    </Link>
  }

  private async load(): Promise<void> {
    try {
      const [records, statistics, attempts] = await Promise.all([
        this.props.services.generated.getAll(),
        this.props.services.progress.getStatisticsForCatalog(GENERATED.catalogId),
        this.props.services.progress.getAttemptsForCatalog(GENERATED.catalogId),
      ])
      this.setState({
        records,
        statisticsByCode: new Map(statistics.map((record) => [record.puzzleCode, record])),
        inProgressCodes: new Set(attempts.map((record) => record.puzzleCode)),
        error: null,
      })
    } catch (error) {
      this.setState({
        error: error instanceof Error ? error.message : 'Unable to load generated puzzles.',
      })
    }
  }

  private getPuzzleClass(code: string): string {
    if (this.state.inProgressCodes.has(code)) return styles.puzzleProgress
    if (this.state.statisticsByCode.has(code)) return styles.puzzleSolved
    return styles.puzzle
  }

  private formatDifficulty(difficulty: Difficulty): string {
    return difficulty[0].toUpperCase() + difficulty.slice(1)
  }
}