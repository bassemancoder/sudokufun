import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, SettingsRepository } from './SettingsRepository'

class MemoryStorage {
  private readonly values = new Map<string, string>()

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

describe('SettingsRepository', () => {
  it('uses defaults when storage is empty or malformed', () => {
    const storage = new MemoryStorage()
    storage.setItem('sudoku-fun-settings', '{broken')

    expect(new SettingsRepository(storage).get()).toEqual(DEFAULT_SETTINGS)
  })

  it('persists completion celebration updates', () => {
    const storage = new MemoryStorage()
    const preferenceTarget = { dataset: {} }
    const repository = new SettingsRepository(storage, preferenceTarget)

    repository.update({
      completionCelebration: false,
      autoRemoveCandidates: false,
      mistakeVibration: false,
      mistakeSound: true,
      showRemainingDigitCounts: false,
      hideSolvedPuzzles: true,
      placedNumberSize: 'large',
      candidateSize: 'extra-large',
      lastCatalogDifficulty: 'medium',
      lastCatalogPage: 3,
    })
    const restored = new SettingsRepository(storage, preferenceTarget)

    expect(restored.get()).toEqual({
      completionCelebration: false,
      autoRemoveCandidates: false,
      mistakeVibration: false,
      mistakeSound: true,
      showRemainingDigitCounts: false,
      hideSolvedPuzzles: true,
      placedNumberSize: 'large',
      candidateSize: 'extra-large',
      lastCatalogDifficulty: 'medium',
      lastCatalogPage: 3,
    })
    expect(restored.getLastCatalogPath()).toBe('/catalog/medium/3')
    expect(preferenceTarget.dataset).toEqual({
      placedNumberSize: 'large',
      candidateSize: 'extra-large',
    })
  })

  it('migrates the combined mistake feedback setting', () => {
    const storage = new MemoryStorage()
    storage.setItem('sudoku-fun-settings', JSON.stringify({ mistakeFeedback: false }))

    const settings = new SettingsRepository(storage).get()

    expect(settings.mistakeVibration).toBe(false)
    expect(settings.mistakeSound).toBe(false)
  })
})