import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('Quick Notes is one undoable and redoable operation', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await expect(page.locator('[data-note-count]:not([data-note-count="0"])')).toHaveCount(0)

  await sudoku.fillQuickNotes()
  await expect(page.locator('[data-note-count]:not([data-note-count="0"])')).not.toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('[data-note-count]:not([data-note-count="0"])')).toHaveCount(0)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.locator('[data-note-count]:not([data-note-count="0"])')).not.toHaveCount(0)
})

test('Ctrl+Z undoes and Ctrl+R redoes a move', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const cellIndex = puzzle.givens.indexOf('0')
  const digit = Number(puzzle.solution[cellIndex])
  const cell = sudoku.cell(cellIndex)

  await cell.click()
  await sudoku.digitButton(digit).click()
  await expect(cell).toHaveAttribute('data-cell-value', String(digit))

  await page.keyboard.press('Control+z')
  await expect(cell).toHaveAttribute('data-cell-value', '0')

  await page.keyboard.press('Control+r')
  await expect(cell).toHaveAttribute('data-cell-value', String(digit))
})

test('Notes mode toggles the active candidate with one cell click', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  const digit = await sudoku.selectDigitWithCandidateAndValue()
  const candidate = page.locator('[data-number-match="candidate"]').first()
  const cellIndex = Number(await candidate.getAttribute('data-cell-index'))
  const cell = sudoku.cell(cellIndex)

  await cell.click()
  await expect(cell).not.toHaveAttribute('data-number-match', 'candidate')
  await expect(cell).toHaveAttribute('aria-selected', 'false')
  await cell.click()

  await expect(cell).toHaveAttribute('data-number-match', 'candidate')
  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-pressed', 'true')
})

test('toggling Notes mode preserves the active number selection', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const numberSix = sudoku.digitButton(6)
  const notes = page.getByRole('button', { name: 'Notes', exact: true })
  await numberSix.click()

  await notes.click()
  await expect(notes).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(numberSix).toHaveAttribute('aria-pressed', 'true')
  await notes.click()

  await expect(notes).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(numberSix).toHaveAttribute('aria-pressed', 'true')
})

test('N toggles Notes mode without clearing the active number', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const numberSix = sudoku.digitButton(6)
  const notes = page.getByRole('button', { name: 'Notes', exact: true })
  await numberSix.click()

  await page.keyboard.press('n')
  await expect(notes).toHaveAttribute('aria-pressed', 'true')
  await expect(numberSix).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('N')
  await expect(notes).toHaveAttribute('aria-pressed', 'false')
  await expect(numberSix).toHaveAttribute('aria-pressed', 'true')
})

test('Doubles and Triples remain independently enabled together', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  const doubleCell = page.locator('[data-note-count="2"]').first()
  const tripleCell = page.locator('[data-note-count="3"]').first()
  await expect(doubleCell).toBeVisible()
  await expect(tripleCell).toBeVisible()

  await page.getByRole('button', { name: 'Discovery' }).click()
  const doubles = page.getByRole('button', { name: 'Doubles' })
  const triples = page.getByRole('button', { name: 'Triples' })
  await doubles.click()
  await triples.click()

  await expect(doubles).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(triples).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(doubleCell).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(tripleCell).toHaveCSS('background-color', 'rgb(223, 242, 233)')
})

test('Reset requires confirmation and clears the current attempt', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  await sudoku.fillQuickNotes()
  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await page.getByRole('button', { name: 'Show hint' }).click()
  await page.getByRole('button', { name: /^Apply / }).click()
  const changedCell = page.locator('[data-given="false"][data-cell-value]:not([data-cell-value="0"])').first()
  await expect(changedCell).toBeVisible()
  await sudoku.waitForSavedAttempt('E-00001')
  await page.getByRole('button', { name: 'Reset' }).click()

  const dialog = page.getByRole('dialog', { name: 'Reset this puzzle?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(changedCell).not.toHaveAttribute('data-cell-value', '0')

  await page.getByRole('button', { name: 'Reset' }).click()
  await dialog.getByRole('button', { name: 'Reset puzzle' }).click()

  await expect(dialog).not.toBeVisible()
  await expect(page.locator('[data-game-timer]')).toHaveText('00:00')
  await expect(page.getByText('0 mistakes', { exact: true })).toBeVisible()
  await expect(page.getByText('0 hints', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeDisabled()
  await expect(page.locator('[data-note-count]:not([data-note-count="0"])')).toHaveCount(0)
  await sudoku.waitForDeletedAttempt('E-00001')
  const values = await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')).join(''),
  )
  expect(values).toBe(puzzle.givens)
})