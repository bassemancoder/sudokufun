import { Component } from 'react'
import { LoaderCircle, WandSparkles, X } from 'lucide-react'
import type { NavigateFunction } from 'react-router-dom'
import type { PuzzleGenerationService } from '../../application/PuzzleGenerationService'
import { DIFFICULTIES, type Difficulty } from '../../constants'
import styles from './GeneratePuzzleDialog.module.css'

interface GeneratePuzzleDialogProps {
  readonly generation: PuzzleGenerationService
  readonly navigate: NavigateFunction
  readonly defaultDifficulty: Difficulty
  readonly onClose: () => void
}

interface GeneratePuzzleDialogState {
  readonly selectedDifficulty: Difficulty
  readonly generating: boolean
  readonly attempted: number
  readonly error: string | null
}

export class GeneratePuzzleDialog extends Component<
  GeneratePuzzleDialogProps,
  GeneratePuzzleDialogState
> {
  public state: GeneratePuzzleDialogState = {
    selectedDifficulty: this.props.defaultDifficulty,
    generating: false,
    attempted: 0,
    error: null,
  }

  private abortController: AbortController | null = null

  public componentWillUnmount(): void {
    this.abortController?.abort()
  }

  public render() {
    return <div
      className={styles.backdrop}
      onClick={() => this.close()}
      onKeyDown={(event) => { if (event.key === 'Escape') this.close() }}
    >
      <div
        aria-labelledby="generate-dialog-title"
        aria-modal="true"
        className={styles.dialog}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>New puzzle</p>
            <h2 id="generate-dialog-title">
              {this.state.generating ? 'Building your grid' : 'Choose a difficulty'}
            </h2>
          </div>
          <button
            aria-label={this.state.generating ? 'Cancel generation' : 'Close'}
            className={styles.iconButton}
            onClick={() => this.close()}
            type="button"
          >
            <X size={20}/>
          </button>
        </header>

        {this.state.generating ? this.renderProgress() : this.renderPicker()}
      </div>
    </div>
  }

  private renderPicker() {
    return <>
      <fieldset className={styles.fieldset}>
        <legend>Difficulty</legend>
        <div className={styles.difficultyGrid}>
          {DIFFICULTIES.map((difficulty) => <button
            aria-pressed={this.state.selectedDifficulty === difficulty}
            className={this.state.selectedDifficulty === difficulty
              ? styles.difficultyActive
              : styles.difficulty}
            key={difficulty}
            onClick={() => this.setState({ selectedDifficulty: difficulty, error: null })}
            type="button"
          >
            {this.formatDifficulty(difficulty)}
          </button>)}
        </div>
      </fieldset>
      {this.state.error !== null && <p className={styles.error} role="alert">{this.state.error}</p>}
      <div className={styles.actions}>
        <button className={styles.secondaryButton} onClick={() => this.close()} type="button">Cancel</button>
        <button className={styles.primaryButton} onClick={() => void this.generate()} type="button">
          <WandSparkles size={18}/>
          Generate
        </button>
      </div>
    </>
  }

  private renderProgress() {
    return <div className={styles.progress} aria-live="polite">
      <LoaderCircle aria-hidden="true" className={styles.spinner} size={36}/>
      <p>Generating a {this.formatDifficulty(this.state.selectedDifficulty)} puzzle</p>
      <span>{this.state.attempted.toLocaleString()} seeds checked</span>
      <button className={styles.secondaryButton} onClick={() => this.close()} type="button">Cancel</button>
    </div>
  }

  private async generate(): Promise<void> {
    this.abortController?.abort()
    const abortController = new AbortController()
    this.abortController = abortController
    this.setState({ generating: true, attempted: 0, error: null })
    try {
      const puzzle = await this.props.generation.generate(this.state.selectedDifficulty, {
        signal: abortController.signal,
        onProgress: (attempted) => {
          if (this.abortController === abortController) this.setState({ attempted })
        },
      })
      this.props.navigate(`/play/${puzzle.code}`)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      this.setState({
        generating: false,
        error: error instanceof Error ? error.message : 'Unable to generate a puzzle.',
      })
    } finally {
      if (this.abortController === abortController) this.abortController = null
    }
  }

  private close(): void {
    this.abortController?.abort()
    this.props.onClose()
  }

  private formatDifficulty(difficulty: Difficulty): string {
    return difficulty[0].toUpperCase() + difficulty.slice(1)
  }
}