import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

const TIERS = [
  ['entry', 'N'],
  ['easy', 'E'],
  ['medium', 'M'],
  ['hard', 'H'],
  ['expert', 'X'],
  ['master', 'R'],
  ['impossible', 'I'],
] as const

const CELEBRATION_CASES = [
  ['confetti', 0, '[data-confetti-piece]', 18],
  ['ripple', 0.25, '[data-ripple-ring]', 4],
  ['box-cascade', 0.5, '[data-box-cascade]', 9],
  ['chain-reaction', 0.75, '[data-chain-runner]', 4],
] as const

async function solveCurrentPuzzle(sudoku: SudokuPage): Promise<void> {
  const puzzle = await sudoku.readCatalogPuzzle()
  for (let digit = 1; digit <= 9; digit += 1) {
    const targetCells = [...puzzle.solution]
      .map((value, index) => ({ digit: Number(value), given: Number(puzzle.givens[index]), index }))
      .filter((cell) => cell.digit === digit && cell.given === 0)
      .map((cell) => cell.index)
    if (targetCells.length === 0) continue
    const digitButton = sudoku.digitButton(digit)
    if (await digitButton.getAttribute('aria-pressed') !== 'true') await digitButton.click()
    const selector = targetCells.map((cellIndex) => `[data-cell-index="${cellIndex}"]`).join(',')
    await sudoku.page.locator(selector).evaluateAll((cells) => {
      cells.forEach((cell) => (cell as HTMLElement).click())
    })
  }
}

test('quick-solves a puzzle from the local development toolbar', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()

  const solveButton = page.getByRole('button', { name: 'Solve', exact: true })
  await expect(solveButton).toBeVisible()
  await solveButton.click()

  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toBeVisible()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toHaveAttribute('data-complete', 'true')
  await expect(page.locator('[data-cell-value="0"]')).toHaveCount(0)
  await expect(solveButton).toBeDisabled()
})

for (const [variant, randomValue, animatedSelector, itemCount] of CELEBRATION_CASES) {
  test(`loops the ${variant} completion celebration`, async ({ page }) => {
    const sudoku = new SudokuPage(page)
    await sudoku.openPuzzle()
    await page.evaluate((value) => { Math.random = () => value }, randomValue)

    await page.getByRole('button', { name: 'Solve', exact: true }).click()

    const celebration = page.locator(`[data-completion-celebration="${variant}"]`)
    await expect(celebration).toBeVisible()
    await expect(celebration.locator(animatedSelector)).toHaveCount(itemCount)
    await expect(celebration.locator(animatedSelector).first()).toHaveCSS(
      'animation-iteration-count',
      'infinite',
    )
  })
}

test('creates a looping mini crater at every chain-reaction landing', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await page.evaluate(() => { Math.random = () => 0.75 })

  await page.getByRole('button', { name: 'Solve', exact: true }).click()

  const craters = page.locator('[data-chain-crater]')
  await expect(craters).toHaveCount(14)
  await expect(page.locator('[data-chain-crater="primary"]')).toHaveCount(4)
  await expect(page.locator('[data-chain-crater="mutated"]')).toHaveCount(3)
  await expect(page.locator('[data-chain-crater="partner"]')).toHaveCount(3)
  await expect(page.locator('[data-chain-crater="fusion"]')).toHaveCount(4)
  await expect(craters.first()).toHaveCSS('animation-iteration-count', 'infinite')
})

test('opens all seven difficulty catalogs with their canonical prefixes', async ({ page }) => {
  await page.goto('./#/catalog/entry/1')

  const difficultyNavigation = page.getByRole('navigation', { name: 'Difficulty' })
  for (const [difficulty] of TIERS) {
    const label = difficulty[0].toUpperCase() + difficulty.slice(1)
    await expect(difficultyNavigation.getByRole('link', { name: label, exact: true })).toBeVisible()
  }

  for (const [difficulty, prefix] of TIERS) {
    await page.goto(`./#/catalog/${difficulty}/1`)
    await page.getByRole('link', { name: '1', exact: true }).evaluate((link) =>
      (link as HTMLElement).click(),
    )
    await expect(page).toHaveURL(new RegExp(`#\\/play\\/${prefix}-00001$`))
    await expect(page.getByRole('heading', { name: `${prefix}-00001` })).toBeVisible()
  }
})

test('opens the puzzle book with a cached legacy catalog manifest', async ({ page }) => {
  test.slow()
  await page.route('**/catalog/manifest.json', async (route) => {
    const response = await route.fetch()
    const manifest = await response.json()
    await route.fulfill({
      json: {
        ...manifest,
        catalogId: 'development-v6',
        development: true,
        minimumHardestTechniqueQuota: 0,
      },
    })
  })

  await page.goto('./#/catalog/entry/1')

  await expect(page.getByRole('heading', { name: 'Choose the next grid.' })).toBeVisible()
  await expect(page.locator('[data-puzzle-code="N-00001"]')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('selects a numbered puzzle from the difficulty catalog', async ({ page }) => {
  await page.goto('./#/catalog/easy/1')

  await expect(page.getByRole('heading', { name: 'Choose the next grid.' })).toBeVisible()
  await expect(page.getByRole('link', { name: '1', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '100', exact: true })).toBeVisible()
  await page.getByRole('link', { name: '100', exact: true }).click()

  await expect(page).toHaveURL(/#\/play\/E-00100$/)
  await expect(page.getByRole('heading', { name: 'E-00100' })).toBeVisible()
})

test('shows 500 puzzles per catalog page', async ({ page }) => {
  await page.goto('./#/catalog/entry/1')
  const topPagination = page.getByRole('navigation', { name: 'Catalog pages above puzzles' })
  const bottomPagination = page.getByRole('navigation', { name: 'Catalog pages below puzzles' })

  await expect(topPagination).toBeVisible()
  await expect(bottomPagination).toBeVisible()
  await expect(page.locator('[data-puzzle-code]')).toHaveCount(500)
  await expect(page.locator('[data-puzzle-code="N-00500"]')).toBeVisible()
  await expect(page.locator('[data-puzzle-code="N-00501"]')).toHaveCount(0)
  await topPagination.getByRole('link', { name: 'Next' }).click()

  await expect(page).toHaveURL(/#\/catalog\/entry\/2$/)
  await expect(page.locator('[data-puzzle-code]')).toHaveCount(500)
  await expect(page.locator('[data-puzzle-code="N-00501"]')).toBeVisible()
  await expect(page.locator('[data-puzzle-code="N-01000"]')).toBeVisible()

  await bottomPagination.getByRole('link', { name: 'Previous' }).click()

  await expect(page).toHaveURL(/#\/catalog\/entry\/1$/)
  await expect(page.locator('[data-puzzle-code="N-00001"]')).toBeVisible()
  await expect(page.locator('[data-puzzle-code="N-00501"]')).toHaveCount(0)
})

test('returns from a puzzle to the last catalog difficulty and page', async ({ page }) => {
  await page.goto('./#/catalog/medium/2')
  const puzzle = page.locator('[data-puzzle-code="M-00501"]')
  await expect(puzzle).toBeVisible()
  await page.reload()
  await expect(puzzle).toBeVisible()

  await puzzle.click()
  await expect(page.getByRole('heading', { name: 'M-00501' })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Puzzles' }).click()

  await expect(page).toHaveURL(/#\/catalog\/medium\/2$/)
  await expect(page.locator('[data-puzzle-code="M-00501"]')).toBeVisible()
})

test('keeps generation and code opening off the puzzle book', async ({ page }) => {
  await page.goto('./#/catalog/easy/1')

  await expect(page.getByRole('textbox', { name: 'Puzzle code' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Generate', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'My Generated' })).toHaveCount(0)
})

test('highlights an unfinished puzzle after its first mutation', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('E-00002')
  await page.getByRole('main').getByRole('link', { name: 'Puzzles' }).click()
  await expect(page.locator('[data-puzzle-code="E-00002"]')).toHaveAttribute(
    'data-puzzle-state',
    'new',
  )

  await sudoku.openPuzzle('E-00001')
  const puzzle = await sudoku.readCatalogPuzzle()
  const cellIndex = [...puzzle.givens].findIndex((value) => value === '0')
  const digit = Number(puzzle.solution[cellIndex])

  await sudoku.digitButton(digit).click()
  await sudoku.cell(cellIndex).click()

  await page.getByRole('main').getByRole('link', { name: 'Puzzles' }).click()
  const startedTile = page.locator('[data-puzzle-code="E-00001"]')

  await expect(startedTile).toHaveAttribute('data-puzzle-state', 'in-progress')
  await expect(startedTile).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(startedTile).toHaveCSS('color', 'rgb(39, 93, 173)')
})

test('resets a malformed saved attempt instead of blocking the puzzle', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const originalGiven = await sudoku.cell(0).getAttribute('data-cell-value')
  await sudoku.fillQuickNotes()
  await sudoku.waitForSavedAttempt('E-00001')
  await page.evaluate((given) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('sudoku-fun')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('attempts', 'readwrite')
      const attempts = transaction.objectStore('attempts')
      const getRequest = attempts.get('catalog-v1:E-00001')
      getRequest.onerror = () => reject(getRequest.error)
      getRequest.onsuccess = () => {
        const attempt = getRequest.result
        attempt.values[0] = given === '1' ? 2 : 1
        attempts.put(attempt)
      }
      transaction.onerror = () => reject(transaction.error)
      transaction.oncomplete = () => {
        database.close()
        resolve()
      }
    }
  }), originalGiven)

  await page.reload()

  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()
  await expect(sudoku.cell(0)).toHaveAttribute('data-cell-value', originalGiven!)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await sudoku.waitForDeletedAttempt('E-00001')
})

test('clears retired on-device catalog progress', async ({ page }) => {
  await page.goto('./favicon-32.png')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('sudoku-fun', 30)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      for (const storeName of ['attempts', 'statistics']) {
        const store = request.result.createObjectStore(storeName, { keyPath: 'id' })
        store.createIndex('catalogId', 'catalogId')
        store.createIndex('puzzleCode', 'puzzleCode')
        store.createIndex('lastPlayedAt', 'lastPlayedAt')
      }
    }
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('attempts', 'readwrite')
      transaction.objectStore('attempts').put({
        id: 'development-v6:E-00001',
        catalogId: 'development-v6',
        puzzleCode: 'E-00001',
        values: Array(81).fill(0),
        notes: Array.from({ length: 81 }, () => []),
        mistakes: 0,
        hintsUsed: 0,
        undoStack: [],
        redoStack: [],
        activeTimeMs: 500,
        startedAt: 100,
        lastPlayedAt: 600,
      })
      transaction.onerror = () => reject(transaction.error)
      transaction.oncomplete = () => {
        database.close()
        resolve()
      }
    }
  }))

  await page.goto('./#/catalog/easy/1')
  await expect(page.locator('[data-puzzle-code="E-00001"]')).toHaveAttribute(
    'data-puzzle-state',
    'new',
  )
})

test('shows the best completion time beneath a solved puzzle number', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await page.evaluate(() => { Math.random = () => 0 })
  await solveCurrentPuzzle(sudoku)

  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toBeVisible()
  const completedBoard = page.getByRole('grid', { name: 'Sudoku board' })
  await expect(completedBoard).toHaveAttribute('data-complete', 'true')
  await expect(completedBoard).not.toHaveCSS('animation-name', 'none')
  await expect(completedBoard).toHaveCSS('animation-iteration-count', 'infinite')
  await expect(sudoku.cell(0)).not.toHaveCSS('animation-name', 'none')
  await expect(sudoku.cell(0)).toHaveCSS('animation-iteration-count', 'infinite')
  await expect(sudoku.cell(0)).toHaveCSS('transform', 'none')
  await expect(sudoku.cell(80)).toHaveCSS('border-bottom-width', '0px')
  expect(await sudoku.cell(80).evaluate((cell) => getComputedStyle(cell).animationDelay)).not.toBe('0s')
  const confetti = page.locator('[data-completion-confetti]')
  await expect(confetti.locator('[data-confetti-piece]')).toHaveCount(18)
  await expect(confetti.locator('[data-confetti-piece]').first()).toHaveCSS('animation-iteration-count', 'infinite')
  await sudoku.waitForSavedStatistics('E-00001')
  await page.getByRole('main').getByRole('link', { name: 'Puzzles' }).click()
  const solvedTile = page.locator('[data-puzzle-code="E-00001"]')

  await expect(solvedTile).toHaveAttribute('data-completion-time', /^\d{2}:\d{2}$/)
  await expect(solvedTile).toContainText(/^1\d{2}:\d{2}$/)
  const hideSolved = page.getByRole('checkbox', { name: 'Hide solved' })
  await expect(hideSolved).not.toBeChecked()
  await hideSolved.check()
  await expect(solvedTile).toHaveCount(0)
  await expect(page.locator('[data-puzzle-code]')).toHaveCount(500)
  await expect(page.locator('[data-puzzle-code="E-00501"]')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Catalog pages above puzzles' })
    .getByText('Page 1 of 4')).toBeVisible()
  await page.reload()
  await expect(hideSolved).toBeChecked()
  await expect(solvedTile).toHaveCount(0)
  await hideSolved.uncheck()
  await expect(solvedTile).toBeVisible()
  await expect(page.locator('[data-puzzle-code="E-00501"]')).toHaveCount(0)
  await solvedTile.click()

  const review = page.locator('[data-completed-review]')
  const solvedBoard = review.getByRole('grid', { name: 'Sudoku board' })
  const solvedCard = review.getByRole('heading', { name: 'Puzzle solved' })
  await expect(solvedBoard).toHaveAttribute('data-complete', 'true')
  await expect(solvedBoard.getByRole('gridcell')).toHaveCount(81)
  expect(await solvedBoard.getByRole('gridcell').evaluateAll(
    (cells) => cells.every((cell) => (cell as HTMLButtonElement).disabled),
  )).toBe(true)
  await expect(review.locator('[data-cell-value="0"]')).toHaveCount(0)
  await expect(solvedCard).toBeVisible()
  await expect(review.getByText(/^Best time: \d{2}:\d{2}$/)).toBeVisible()
  await expect(review.getByText(/^Latest time: \d{2}:\d{2}$/)).toBeVisible()
  await expect(review.getByText('1 completions')).toBeVisible()
  await expect(review.getByRole('button', { name: 'Replay' })).toBeVisible()
  await expect(page.getByLabel('Number pad')).toHaveCount(0)
  await expect(page.locator('[data-completion-celebration]')).toHaveCount(0)
  const boardBox = await solvedBoard.boundingBox()
  const headingBox = await solvedCard.boundingBox()
  expect(headingBox!.y).toBeGreaterThan(boardBox!.y + boardBox!.height)

  await review.getByRole('button', { name: 'Replay' }).click()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toHaveAttribute('data-complete', 'false')
  await expect(page.getByLabel('Number pad')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Puzzle solved' })).toHaveCount(0)
})

test('undoes a completed puzzle without recording another completion on redo', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await solveCurrentPuzzle(sudoku)
  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toBeVisible()
  await sudoku.waitForSavedStatistics('E-00001')

  for (const label of ['Notes', 'Quick notes', 'Redo', 'Detailed hint', 'Check', 'Clear', 'Discovery']) {
    await expect(page.getByRole('button', { name: label, exact: true })).toBeDisabled()
  }
  await expect(page.getByLabel('Number pad').getByRole('button')).toHaveCount(9)
  expect(await page.getByLabel('Number pad').getByRole('button').evaluateAll(
    (buttons) => buttons.every((button) => (button as HTMLButtonElement).disabled),
  )).toBe(true)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Reset', exact: true })).toBeEnabled()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toHaveCount(0)
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toHaveAttribute('data-complete', 'false')
  await expect(page.locator('[data-cell-value="0"]')).toHaveCount(1)
  await expect(page.getByLabel('Number pad').getByRole('button').first()).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Quick notes' })).toBeEnabled()
  await sudoku.waitForSavedAttempt('E-00001')

  await page.reload()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toBeVisible()
  await sudoku.waitForDeletedAttempt('E-00001')
  await expect.poll(() => readCompletionCount(page, 'E-00001')).toBe(1)
})

test('disables completion motion when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await solveCurrentPuzzle(sudoku)

  await expect(page.getByRole('heading', { name: 'Puzzle complete' })).toBeVisible()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toHaveCSS('animation-name', 'none')
  await expect(sudoku.cell(0)).toHaveCSS('animation-name', 'none')
  await expect(page.locator('[data-completion-panel]')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('[data-completion-celebration]')).toBeHidden()
})

async function readCompletionCount(page: import('@playwright/test').Page, puzzleCode: string) {
  return page.evaluate((code) => new Promise<number>((resolve) => {
    const request = indexedDB.open('sudoku-fun')
    request.onerror = () => resolve(0)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('statistics', 'readonly')
      const recordRequest = transaction.objectStore('statistics').index('puzzleCode').get(code)
      recordRequest.onerror = () => resolve(0)
      recordRequest.onsuccess = () => {
        database.close()
        resolve(recordRequest.result?.completionCount ?? 0)
      }
    }
  }), puzzleCode)
}

test('generates, reopens, and shares a puzzle from My Generated', async ({ browser, page }) => {
  test.setTimeout(120_000)
  await page.goto('./#/catalog/entry/1')

  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Generated' }).click()
  await expect(page).toHaveURL(/#\/generated$/)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Choose a difficulty' })
  await expect(dialog).toBeVisible()
  for (const [difficulty] of TIERS) {
    const label = difficulty[0].toUpperCase() + difficulty.slice(1)
    await expect(dialog.getByRole('button', { name: label, exact: true })).toBeVisible()
  }
  await dialog.getByRole('button', { name: 'Entry', exact: true }).click()
  await dialog.getByRole('button', { name: 'Generate', exact: true }).click()

  await expect(page).toHaveURL(/#\/play\/G1-N-[0-9A-Z]+$/, { timeout: 110_000 })
  const code = decodeURIComponent(page.url().split('/play/')[1])
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()
  await expect(page.locator('[data-compact-code]')).toHaveText(/^G1-N-[0-9A-Z]{4}$/)
  expect(await page.evaluate(() => document.body.scrollWidth <= document.body.clientWidth)).toBe(true)
  const identityBox = await page.locator('[data-game-identity]').boundingBox()
  const statsBox = await page.locator('[data-game-stats]').boundingBox()
  expect(identityBox!.x + identityBox!.width).toBeLessThanOrEqual(statsBox!.x)
  const originalValues = await page.locator('[data-cell-index]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')).join(''),
  )

  const recipientContext = await browser.newContext()
  const recipientPage = await recipientContext.newPage()
  await recipientPage.goto(`./#/play/${code}`)
  await expect(recipientPage.getByRole('heading', { name: code })).toBeVisible({ timeout: 110_000 })
  const recipientValues = await recipientPage.locator('[data-cell-index]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')).join(''),
  )
  expect(recipientValues).toBe(originalValues)
  await recipientContext.close()

  await page.getByRole('button', { name: 'Quick notes' }).click()
  await page.getByRole('main').getByRole('link', { name: 'Generated' }).click()
  await expect(page).toHaveURL(/#\/generated$/)
  const generatedTile = page.locator(`[data-puzzle-code="${code}"]`)
  await expect(generatedTile).toBeVisible()
  await expect(generatedTile).toContainText('In progress')

  await page.reload()
  await page.locator(`[data-puzzle-code="${code}"]`).click()
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
})