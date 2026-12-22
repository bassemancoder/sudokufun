import { expect, type Locator, type Page } from '@playwright/test'

interface CatalogPuzzle {
  readonly givens: string
  readonly solution: string
}

export class SudokuPage {
  public constructor(public readonly page: Page) {}

  public async openPuzzle(code = 'E-00001'): Promise<void> {
    await this.page.goto(`./#/play/${code}`)
    await expect(this.page.getByRole('heading', { name: code })).toBeVisible()
    await expect(this.page.getByRole('gridcell')).toHaveCount(81)
  }

  public digitButton(digit: number): Locator {
    return this.page.locator(`[data-digit="${digit}"]`)
  }

  public cell(cellIndex: number): Locator {
    return this.page.locator(`[data-cell-index="${cellIndex}"]`)
  }

  public editableCells(): Locator {
    return this.page.locator('[data-given="false"]')
  }

  public async fillQuickNotes(): Promise<void> {
    await this.page.getByRole('button', { name: 'Quick notes' }).click()
  }

  public async selectDigitWithCandidateAndValue(minimumRemaining = 1): Promise<number> {
    for (let digit = 1; digit <= 9; digit += 1) {
      const remaining = Number(await this.digitButton(digit).getAttribute('data-remaining'))
      if (remaining < minimumRemaining) continue
      await this.digitButton(digit).click()
      if (
        await this.page.locator('[data-number-match="value"]').count() > 0 &&
        await this.page.locator('[data-number-match="candidate"]').count() > 0
      ) {
        return digit
      }
    }
    throw new Error('No digit has both a placed value and a candidate note.')
  }

  public async readCatalogPuzzle(): Promise<CatalogPuzzle> {
    return this.page.evaluate(async () => {
      const baseUrl = window.location.href.split('#')[0]
      const response = await fetch(new URL('catalog/easy/page-1.json', baseUrl))
      return (await response.json()).puzzles[0]
    })
  }

  public async waitForSavedStatistics(puzzleCode: string): Promise<void> {
    await expect.poll(() => this.page.evaluate((code) => new Promise<boolean>((resolve) => {
      const openRequest = indexedDB.open('sudoku-fun')
      openRequest.onerror = () => resolve(false)
      openRequest.onsuccess = () => {
        const database = openRequest.result
        if (!database.objectStoreNames.contains('statistics')) {
          database.close()
          resolve(false)
          return
        }
        const transaction = database.transaction('statistics', 'readonly')
        const request = transaction.objectStore('statistics').index('puzzleCode').get(code)
        request.onerror = () => resolve(false)
        request.onsuccess = () => {
          database.close()
          resolve(request.result !== undefined)
        }
      }
    }), puzzleCode)).toBe(true)
  }

  public async waitForSavedAttempt(puzzleCode: string): Promise<void> {
    await expect.poll(() => this.hasIndexedRecord('attempts', puzzleCode)).toBe(true)
  }

  public async waitForDeletedAttempt(puzzleCode: string): Promise<void> {
    await expect.poll(() => this.hasIndexedRecord('attempts', puzzleCode)).toBe(false)
  }

  private async hasIndexedRecord(storeName: 'attempts' | 'statistics', puzzleCode: string): Promise<boolean> {
    return this.page.evaluate(({ storeName: store, code }) => new Promise<boolean>((resolve) => {
      const openRequest = indexedDB.open('sudoku-fun')
      openRequest.onerror = () => resolve(false)
      openRequest.onsuccess = () => {
        const database = openRequest.result
        if (!database.objectStoreNames.contains(store)) {
          database.close()
          resolve(false)
          return
        }
        const transaction = database.transaction(store, 'readonly')
        const request = transaction.objectStore(store).index('puzzleCode').get(code)
        request.onerror = () => resolve(false)
        request.onsuccess = () => {
          database.close()
          resolve(request.result !== undefined)
        }
      }
    }), { storeName, code: puzzleCode })
  }
}