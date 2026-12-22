import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('persists and applies independent mistake feedback settings', async ({ page }) => {
  await page.addInitScript(() => {
    const feedbackWindow = window as typeof window & { mistakeVibrations: VibratePattern[] }
    feedbackWindow.mistakeVibrations = []
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern: VibratePattern) => {
        feedbackWindow.mistakeVibrations.push(pattern)
        return true
      },
    })
  })
  await page.goto('./#/settings')
  const vibration = page.getByRole('checkbox', { name: 'Vibrate on mistakes' })
  const sound = page.getByRole('checkbox', { name: 'Play sound on mistakes' })
  await expect(vibration).toBeChecked()
  await expect(sound).toBeChecked()
  await sound.uncheck()
  await page.reload()
  await expect(vibration).toBeChecked()
  await expect(sound).not.toBeChecked()

  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const firstCell = puzzle.givens.indexOf('0')
  await placeWrongDigit(sudoku, puzzle.solution, firstCell)
  await expect.poll(() => page.evaluate(() => (
    window as typeof window & { mistakeVibrations: VibratePattern[] }
  ).mistakeVibrations.length)).toBe(1)

  await page.goto('./#/settings')
  await vibration.uncheck()
  await sound.check()
  await page.reload()
  await expect(vibration).not.toBeChecked()
  await expect(sound).toBeChecked()

  await sudoku.openPuzzle()
  const secondCell = puzzle.givens.indexOf('0', firstCell + 1)
  await placeWrongDigit(sudoku, puzzle.solution, secondCell)
  expect(await page.evaluate(() => (
    window as typeof window & { mistakeVibrations: VibratePattern[] }
  ).mistakeVibrations.length)).toBe(0)
})

test('persists the completion celebration setting', async ({ page }) => {
  await page.goto('./#/catalog/entry/1')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/#\/settings$/)
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()

  const celebration = page.getByRole('checkbox', { name: 'Celebrate completed puzzles' })
  await expect(celebration).toBeChecked()

  await celebration.uncheck()
  await page.reload()

  await expect(celebration).not.toBeChecked()

  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await solveCurrentPuzzle(sudoku)

  const completedBoard = page.getByRole('grid', { name: 'Sudoku board' })
  await expect(completedBoard).toHaveAttribute('data-complete', 'true')
  await expect(completedBoard).toHaveCSS('animation-name', 'none')
  await expect(page.locator('[data-completion-celebration]')).toHaveCount(0)
  await expect(page.locator('[data-completion-panel]')).toHaveCSS('animation-name', 'none')
})

test('persists and applies placed-number and candidate sizes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('./#/settings')
  expect(await page.evaluate(() => document.body.scrollWidth <= document.body.clientWidth)).toBe(true)
  const placedSizes = page.getByRole('group', { name: 'Placed numbers size' })
  const candidateSizes = page.getByRole('group', { name: 'Candidates size' })
  await expect(placedSizes.getByRole('button', { name: 'Default' })).toHaveAttribute('aria-pressed', 'true')
  await expect(candidateSizes.getByRole('button', { name: 'Default' })).toHaveAttribute('aria-pressed', 'true')

  await placedSizes.getByRole('button', { name: 'Extra large' }).click()
  await candidateSizes.getByRole('button', { name: 'Extra large' }).click()
  await page.reload()
  await expect(placedSizes.getByRole('button', { name: 'Extra large' })).toHaveAttribute('aria-pressed', 'true')
  await expect(candidateSizes.getByRole('button', { name: 'Extra large' })).toHaveAttribute('aria-pressed', 'true')
  const extraLarge = await measureGridText(page)

  await page.goto('./#/settings')
  await placedSizes.getByRole('button', { name: 'Small' }).click()
  await candidateSizes.getByRole('button', { name: 'Small' }).click()
  const small = await measureGridText(page)

  expect(extraLarge.placed).toBeGreaterThan(small.placed)
  expect(extraLarge.candidate).toBeGreaterThan(small.candidate)
})

test('applies candidate removal and remaining count settings', async ({ page }) => {
  await page.goto('./#/settings')
  const autoRemove = page.getByRole('checkbox', { name: 'Auto-remove candidates' })
  const remainingCounts = page.getByRole('checkbox', { name: 'Show remaining digit counts' })
  await expect(autoRemove).toBeChecked()
  await expect(remainingCounts).toBeChecked()

  await autoRemove.uncheck()
  await remainingCounts.uncheck()
  await page.reload()
  await expect(autoRemove).not.toBeChecked()
  await expect(remainingCounts).not.toBeChecked()

  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await expect(page.locator('[data-digit-remaining-label]')).toHaveCount(0)
  const puzzle = await sudoku.readCatalogPuzzle()
  await sudoku.fillQuickNotes()
  const placement = await page.evaluate(({ givens, solution }) => {
    for (let target = 0; target < givens.length; target += 1) {
      if (givens[target] !== '0') continue
      const digit = Number(solution[target])
      const row = Math.floor(target / 9)
      const column = target % 9
      const boxRow = Math.floor(row / 3) * 3
      const boxColumn = Math.floor(column / 3) * 3
      for (let peer = 0; peer < givens.length; peer += 1) {
        if (peer === target || givens[peer] !== '0') continue
        const peerRow = Math.floor(peer / 9)
        const peerColumn = peer % 9
        const sharesHouse = peerRow === row || peerColumn === column ||
          (Math.floor(peerRow / 3) * 3 === boxRow && Math.floor(peerColumn / 3) * 3 === boxColumn)
        if (!sharesHouse) continue
        const note = document.querySelector(
          `[data-cell-index="${peer}"] [data-note-digit="${digit}"]`,
        )
        if (note?.textContent === String(digit)) return { digit, peer, target }
      }
    }
    return null
  }, puzzle)
  expect(placement).not.toBeNull()

  const peerNote = sudoku.cell(placement!.peer).locator(`[data-note-digit="${placement!.digit}"]`)
  await expect(peerNote).toHaveText(String(placement!.digit))
  await sudoku.digitButton(placement!.digit).click()
  await sudoku.cell(placement!.target).click()
  await expect(peerNote).toHaveText(String(placement!.digit))
})

async function measureGridText(page: import('@playwright/test').Page) {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  return {
    placed: await sudoku.cell(0).evaluate((cell) => Number.parseFloat(getComputedStyle(cell).fontSize)),
    candidate: await page.locator('[data-candidate-grid]').first().evaluate(
      (grid) => Number.parseFloat(getComputedStyle(grid).fontSize),
    ),
  }
}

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
    await sudoku.page.locator(
      targetCells.map((cellIndex) => `[data-cell-index="${cellIndex}"]`).join(','),
    ).evaluateAll((cells) => cells.forEach((cell) => (cell as HTMLElement).click()))
  }
}

async function placeWrongDigit(
  sudoku: SudokuPage,
  solution: string,
  cellIndex: number,
): Promise<void> {
  const wrongDigit = Number(solution[cellIndex]) === 1 ? 2 : 1
  await sudoku.cell(cellIndex).click()
  await sudoku.digitButton(wrongDigit).click()
}