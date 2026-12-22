import { expect, test } from '@playwright/test'
import { CATALOG } from '../src/constants'

interface PracticeIndexData {
  readonly catalogId: string
  readonly techniqueVersion: number
  readonly puzzlesByTechnique: Readonly<Record<string, readonly string[]>>
}

test('lists supported techniques and opens a curated puzzle', async ({ page }) => {
  const index = await readPracticeIndex(page)
  await page.goto('./#/practice')

  await expect(page.getByRole('heading', { name: 'Practice', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Intermediate Methods' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Advanced Methods' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Expert Methods' })).toBeVisible()
  await expect(page.locator('[data-technique-id]')).toHaveCount(
    Object.keys(index.puzzlesByTechnique).length,
  )

  await page.locator('[data-technique-id="xy-wing"]').click()
  await expect(page).toHaveURL(/#\/practice\/xy-wing\/1$/)
  await expect(page.getByRole('heading', { name: 'XY-Wing' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View lesson' })).toBeVisible()
  await expect(page.locator('[data-puzzle-code]')).toHaveCount(
    Math.min(500, index.puzzlesByTechnique['xy-wing'].length),
  )

  const firstCode = await page.locator('[data-puzzle-code]').first().getAttribute('data-puzzle-code')
  await page.locator('[data-puzzle-code]').first().click()
    await expect(page).toHaveURL(new RegExp(`#/play/${firstCode}/practice/xy-wing/1$`))
    await expect(page.locator('[data-practice-exercise]')).toContainText('XY-Wing')
    expect(await page.locator('[data-given="false"]:not([data-cell-value="0"])').count()).toBeGreaterThan(0)
    expect(await page.locator('[data-cell-value="0"][data-note-count]:not([data-note-count="0"])').count()).toBeGreaterThan(0)
    await expect(page.getByRole('button', { name: 'Solve', exact: true })).toHaveCount(0)

    await page.getByRole('button', { name: 'Detailed hint' }).click()
    await expect(page.locator('[data-hint-technique]')).toHaveText('XY-Wing')
    await page.getByRole('button', { name: 'Show hint' }).click()
    await page.getByRole('button', { name: /^Apply \d+ eliminations?$/ }).click()

    await expect(page.getByRole('heading', { name: 'Technique complete' })).toBeVisible()
    await expect(page.getByRole('grid', { name: 'Sudoku board' })).toHaveAttribute('data-complete', 'true')
    await expect(page.getByRole('button', { name: 'Next practice puzzle' })).toBeVisible()
    await expect.poll(() => countNormalProgressRecords(page, firstCode!)).toBe(0)
})

test('paginates techniques with more than 500 featured puzzles', async ({ page }) => {
  const index = await readPracticeIndex(page)
  const techniqueId = 'xy-wing'
  const codes = createPaginatedCodes(index.puzzlesByTechnique[techniqueId])
  await mockPracticeTechnique(page, index, techniqueId, codes)
  const expectedSecondPageCount = Math.min(500, codes.length - 500)
  const pageCount = Math.ceil(codes.length / 500)
  await page.goto(`./#/practice/${techniqueId}/1`)

  await page.getByRole('link', { name: 'Next' }).click()

  await expect(page).toHaveURL(new RegExp(`#\\/practice\\/${techniqueId}\\/2$`))
  await expect(page.locator('[data-puzzle-code]')).toHaveCount(expectedSecondPageCount)
  await expect(page.getByText(`Page 2 of ${pageCount}`)).toBeVisible()
})

test('redirects techniques without curated practice puzzles', async ({ page }) => {
  await page.goto('./#/practice/naked-single/1')

  await expect(page).toHaveURL(/#\/practice$/)
  await expect(page.getByText('Select a technique to see its practice puzzles.')).toBeVisible()
})

test('sorts unsolved puzzles first and can hide solved practice puzzles', async ({ page }) => {
  const index = await readPracticeIndex(page)
  const techniqueId = 'xy-wing'
  const codes = index.puzzlesByTechnique[techniqueId]
  const solvedCode = codes[0]
  await seedCompletion(page, solvedCode)
  await page.goto(`./#/practice/${techniqueId}/1`)

  await expect(page.locator('[data-puzzle-code]').first()).not.toHaveAttribute(
    'data-puzzle-code',
    solvedCode,
  )
  await expect(page.locator(`[data-puzzle-code="${solvedCode}"]`)).toHaveAttribute(
    'data-puzzle-state',
    'solved',
  )

  await page.getByRole('checkbox', { name: 'Hide solved' }).check()
  await expect(page.locator(`[data-puzzle-code="${solvedCode}"]`)).toHaveCount(0)
})

test('keeps Practice navigation and content inside the mobile viewport', async ({ page }) => {
  await page.goto('./#/practice/xy-wing/1')

  await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', {
    name: 'Practice',
  })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

async function readPracticeIndex(page: import('@playwright/test').Page): Promise<PracticeIndexData> {
  const response = await page.request.get('./catalog/practice-index.json')
  expect(response.ok()).toBe(true)
  return response.json() as Promise<PracticeIndexData>
}

async function countNormalProgressRecords(
  page: import('@playwright/test').Page,
  puzzleCode: string,
): Promise<number> {
  return page.evaluate(({ catalogId, code }) => new Promise<number>((resolve) => {
    const request = indexedDB.open('sudoku-fun')
    request.onerror = () => resolve(0)
    request.onsuccess = () => {
      const database = request.result
      const stores = ['attempts', 'statistics'].filter((name) =>
        database.objectStoreNames.contains(name),
      )
      if (stores.length === 0) {
        database.close()
        resolve(0)
        return
      }
      const transaction = database.transaction(stores, 'readonly')
      let count = 0
      stores.forEach((storeName) => {
        const recordRequest = transaction.objectStore(storeName).get(`${catalogId}:${code}`)
        recordRequest.onsuccess = () => { if (recordRequest.result !== undefined) count += 1 }
      })
      transaction.oncomplete = () => {
        database.close()
        resolve(count)
      }
      transaction.onerror = () => resolve(count)
    }
  }), { catalogId: CATALOG.id, code: puzzleCode })
}

function createPaginatedCodes(existing: readonly string[]): readonly string[] {
  const codes = new Set(existing)
  for (let index = 1; codes.size < 501; index += 1) {
    codes.add(`M-${String(index).padStart(5, '0')}`)
  }
  return [...codes]
}

async function mockPracticeTechnique(
  page: import('@playwright/test').Page,
  index: PracticeIndexData,
  techniqueId: string,
  codes: readonly string[],
): Promise<void> {
  await page.route('**/catalog/practice-index.json', (route) => route.fulfill({
    json: {
      ...index,
      puzzlesByTechnique: {
        ...index.puzzlesByTechnique,
        [techniqueId]: codes,
      },
    },
  }))
}

async function seedCompletion(
  page: import('@playwright/test').Page,
  puzzleCode: string,
): Promise<void> {
  await page.goto('./favicon-32.png')
  await page.evaluate(({ code, catalogId }) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('sudoku-fun', 40)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      for (const storeName of ['attempts', 'statistics']) {
        if (request.result.objectStoreNames.contains(storeName)) continue
        const store = request.result.createObjectStore(storeName, { keyPath: 'id' })
        store.createIndex('catalogId', 'catalogId')
        store.createIndex('puzzleCode', 'puzzleCode')
        store.createIndex('lastPlayedAt', 'lastPlayedAt')
      }
    }
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('statistics', 'readwrite')
      transaction.objectStore('statistics').put({
        id: `${catalogId}:${code}`,
        catalogId,
        puzzleCode: code,
        completionCount: 1,
        bestActiveTimeMs: 60_000,
        lowestMistakes: 0,
        lowestHintsUsed: 0,
        latestResult: {
          activeTimeMs: 60_000,
          mistakes: 0,
          hintsUsed: 0,
          completedAt: 100_000,
        },
        lastPlayedAt: 100_000,
      })
      transaction.onerror = () => reject(transaction.error)
      transaction.oncomplete = () => {
        database.close()
        resolve()
      }
    }
  }), { code: puzzleCode, catalogId: CATALOG.id })
}
