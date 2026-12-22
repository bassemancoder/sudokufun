import { DIFFICULTIES, type Difficulty } from '../constants'

export const GRID_TEXT_SIZES = ['small', 'medium', 'default', 'large', 'extra-large'] as const
export type GridTextSize = (typeof GRID_TEXT_SIZES)[number]

export interface AppSettings {
  readonly completionCelebration: boolean
  readonly autoRemoveCandidates: boolean
  readonly mistakeVibration: boolean
  readonly mistakeSound: boolean
  readonly showRemainingDigitCounts: boolean
  readonly hideSolvedPuzzles: boolean
  readonly placedNumberSize: GridTextSize
  readonly candidateSize: GridTextSize
  readonly lastCatalogDifficulty: Difficulty | null
  readonly lastCatalogPage: number | null
}

export const DEFAULT_SETTINGS: AppSettings = {
  completionCelebration: true,
  autoRemoveCandidates: true,
  mistakeVibration: true,
  mistakeSound: true,
  showRemainingDigitCounts: true,
  hideSolvedPuzzles: false,
  placedNumberSize: 'default',
  candidateSize: 'default',
  lastCatalogDifficulty: null,
  lastCatalogPage: null,
}

const SETTINGS_STORAGE_KEY = 'sudoku-fun-settings'

type StoredSettings = Partial<Record<keyof AppSettings, unknown>> & {
  readonly mistakeFeedback?: unknown
}

interface SettingsStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface SettingsPreferenceTarget {
  readonly dataset: {
    placedNumberSize?: string
    candidateSize?: string
  }
}

export class SettingsRepository {
  private readonly storage: SettingsStorage | null
  private readonly preferenceTarget: SettingsPreferenceTarget | null
  private readonly listeners = new Set<(settings: AppSettings) => void>()
  private settings: AppSettings

  public constructor(
    storage: SettingsStorage | null = globalThis.localStorage ?? null,
    preferenceTarget: SettingsPreferenceTarget | null = typeof document === 'undefined'
      ? null
      : document.documentElement,
  ) {
    this.storage = storage
    this.preferenceTarget = preferenceTarget
    this.settings = this.load()
    this.applyDocumentPreferences()
  }

  public get(): AppSettings {
    return this.settings
  }

  public getLastCatalogPath(): string | null {
    if (
      this.settings.lastCatalogDifficulty === null ||
      this.settings.lastCatalogPage === null
    ) return null
    return `/catalog/${this.settings.lastCatalogDifficulty}/${this.settings.lastCatalogPage}`
  }

  public update(changes: Partial<AppSettings>): AppSettings {
    this.settings = { ...this.settings, ...changes }
    this.storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings))
    this.applyDocumentPreferences()
    this.listeners.forEach((listener) => listener(this.settings))
    return this.settings
  }

  public subscribe(listener: (settings: AppSettings) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private load(): AppSettings {
    try {
      const saved = JSON.parse(
        this.storage?.getItem(SETTINGS_STORAGE_KEY) ?? '{}',
      ) as StoredSettings
      const legacyMistakeFeedback = this.boolean(saved.mistakeFeedback, true)
      return {
        completionCelebration: this.boolean(saved.completionCelebration, DEFAULT_SETTINGS.completionCelebration),
        autoRemoveCandidates: this.boolean(saved.autoRemoveCandidates, DEFAULT_SETTINGS.autoRemoveCandidates),
        mistakeVibration: this.boolean(saved.mistakeVibration, legacyMistakeFeedback),
        mistakeSound: this.boolean(saved.mistakeSound, legacyMistakeFeedback),
        showRemainingDigitCounts: this.boolean(saved.showRemainingDigitCounts, DEFAULT_SETTINGS.showRemainingDigitCounts),
        hideSolvedPuzzles: this.boolean(saved.hideSolvedPuzzles, DEFAULT_SETTINGS.hideSolvedPuzzles),
        placedNumberSize: this.gridTextSize(saved.placedNumberSize, DEFAULT_SETTINGS.placedNumberSize),
        candidateSize: this.gridTextSize(saved.candidateSize, DEFAULT_SETTINGS.candidateSize),
        lastCatalogDifficulty: this.optionalDifficulty(saved.lastCatalogDifficulty),
        lastCatalogPage: this.optionalPositiveInteger(saved.lastCatalogPage),
      }
    } catch {
      return DEFAULT_SETTINGS
    }
  }

  private boolean(value: unknown, fallback: boolean): boolean {
    return typeof value === 'boolean' ? value : fallback
  }

  private gridTextSize(value: unknown, fallback: GridTextSize): GridTextSize {
    return GRID_TEXT_SIZES.includes(value as GridTextSize) ? value as GridTextSize : fallback
  }

  private optionalDifficulty(value: unknown): Difficulty | null {
    return DIFFICULTIES.includes(value as Difficulty)
      ? value as Difficulty
      : null
  }

  private optionalPositiveInteger(value: unknown): number | null {
    return Number.isInteger(value) && Number(value) > 0
      ? Number(value)
      : null
  }

  private applyDocumentPreferences(): void {
    if (this.preferenceTarget === null) return
    this.preferenceTarget.dataset.placedNumberSize = this.settings.placedNumberSize
    this.preferenceTarget.dataset.candidateSize = this.settings.candidateSize
  }
}