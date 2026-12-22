import { Component } from 'react'
import {
  GRID_TEXT_SIZES,
  type AppSettings,
  type GridTextSize,
  type SettingsRepository,
} from '../../data/SettingsRepository'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  readonly settings: SettingsRepository
}

interface SettingsPageState {
  readonly values: AppSettings
}

export class SettingsPage extends Component<SettingsPageProps, SettingsPageState> {
  public state: SettingsPageState = { values: this.props.settings.get() }
  private unsubscribe: (() => void) | null = null

  public componentDidMount(): void {
    this.unsubscribe = this.props.settings.subscribe((values) => this.setState({ values }))
  }

  public componentWillUnmount(): void {
    this.unsubscribe?.()
  }

  public render() {
    return <section className={styles.settingsPage} data-settings-page>
      <header className={styles.intro}>
        <p>On this device</p>
        <h1>Settings</h1>
      </header>
      <section className={styles.group} aria-labelledby="gameplay-settings">
        <h2 id="gameplay-settings">Gameplay</h2>
        {this.toggle('Auto-remove candidates', 'autoRemoveCandidates')}
        {this.toggle('Vibrate on mistakes', 'mistakeVibration')}
        {this.toggle('Play sound on mistakes', 'mistakeSound')}
        {this.toggle('Show remaining digit counts', 'showRemainingDigitCounts')}
      </section>
      <section className={styles.group} aria-labelledby="completion-settings">
        <h2 id="completion-settings">Completion</h2>
        {this.toggle('Celebrate completed puzzles', 'completionCelebration')}
      </section>
      <section className={styles.group} aria-labelledby="grid-settings">
        <h2 id="grid-settings">Grid numbers</h2>
        {this.sizeControl('Placed numbers', 'placedNumberSize')}
        {this.sizeControl('Candidates', 'candidateSize')}
      </section>
    </section>
  }

  private toggle(
    label: string,
    key: 'completionCelebration' | 'autoRemoveCandidates' | 'mistakeVibration' | 'mistakeSound' | 'showRemainingDigitCounts',
  ) {
    return <label className={styles.setting}>
      <span>{label}</span>
      <input
        checked={this.state.values[key]}
        className={styles.toggle}
        onChange={(event) => this.props.settings.update({ [key]: event.target.checked })}
        type="checkbox"
      />
    </label>
  }

  private sizeControl(
    label: string,
    key: 'placedNumberSize' | 'candidateSize',
  ) {
    return <fieldset className={styles.sizeSetting}>
      <legend>{label}</legend>
      <div aria-label={`${label} size`} className={styles.sizeOptions} role="group">
        {GRID_TEXT_SIZES.map((size) => <button
          aria-pressed={this.state.values[key] === size}
          className={this.state.values[key] === size ? styles.sizeActive : styles.sizeOption}
          key={size}
          onClick={() => this.setSize(key, size)}
          type="button"
        >
          {this.sizeLabel(size)}
        </button>)}
      </div>
    </fieldset>
  }

  private setSize(key: 'placedNumberSize' | 'candidateSize', size: GridTextSize): void {
    this.props.settings.update({ [key]: size })
  }

  private sizeLabel(size: GridTextSize): string {
    if (size === 'extra-large') return 'Extra large'
    return size[0].toUpperCase() + size.slice(1)
  }
}