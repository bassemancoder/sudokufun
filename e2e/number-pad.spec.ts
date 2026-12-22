import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('enables answer checking by default', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const wrongCell = [...puzzle.givens].findIndex((given, cellIndex) =>
    given === '0' && puzzle.solution[cellIndex] !== '1',
  )

  await expect(page.getByRole('button', { name: 'Check' })).toHaveCSS(
    'background-color',
    'rgb(228, 238, 251)',
  )
  await sudoku.digitButton(1).click()
  await sudoku.cell(wrongCell).click()

  await expect(sudoku.cell(wrongCell)).toHaveCSS('background-color', 'rgb(251, 229, 225)')
  await expect(page.getByText('1 mistakes', { exact: true })).toBeVisible()
})

test('highlights the active number and every matching value or candidate cell', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  const digit = await sudoku.selectDigitWithCandidateAndValue()

  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-number-match="value"]').first()).toHaveCSS('background-color', 'rgb(207, 233, 229)')
  await expect(page.locator('[data-number-match="candidate"]').first()).toHaveCSS('background-color', 'rgb(238, 226, 246)')
})

test('digit keys behave like number pad clicks', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()

  await page.keyboard.press('1')
  await expect(sudoku.digitButton(1)).toHaveAttribute('aria-pressed', 'true')

  await page.keyboard.press('1')
  await expect(sudoku.digitButton(1)).toHaveAttribute('aria-pressed', 'false')
})

test('tapping the active number again clears all selection', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  const digit = await sudoku.selectDigitWithCandidateAndValue()
  const button = sudoku.digitButton(digit)

  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-number-match]')).not.toHaveCount(0)
  await button.click()

  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('[data-number-match]')).toHaveCount(0)
  await expect(page.locator('[aria-selected="true"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Clear' })).toBeDisabled()
})

test('cell-first entry clears the grid selection and activates the chosen number', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const cell = sudoku.editableCells().first()
  await cell.click()
  await expect(cell).toHaveAttribute('aria-selected', 'true')

  await sudoku.digitButton(6).click()

  await expect(cell).toHaveAttribute('aria-selected', 'false')
  await expect(sudoku.digitButton(6)).toHaveAttribute('aria-pressed', 'true')
})

test('tapping a selected cell again clears all selection', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const cell = sudoku.editableCells().first()

  await cell.click()
  await expect(cell).toHaveAttribute('aria-selected', 'true')
  await cell.click()

  await expect(cell).toHaveAttribute('aria-selected', 'false')
  await expect(page.locator('[aria-selected="true"]')).toHaveCount(0)
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Check' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Clear' })).toBeDisabled()
})

test('number-first entry places rapidly and switching numbers does not overwrite the last cell', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  const digit = await sudoku.selectDigitWithCandidateAndValue(2)
  const candidate = page.locator('[data-number-match="candidate"]').first()
  const cellIndex = await candidate.getAttribute('data-cell-index')
  const cell = sudoku.cell(Number(cellIndex))

  await cell.click()
  await expect(cell).toHaveText(String(digit))
  await expect(cell).toHaveAttribute('aria-selected', 'false')
  const nextButton = sudoku.digitButton(digit === 9 ? 1 : digit + 1)
  await nextButton.click()

  await expect(cell).toHaveText(String(digit))
  await expect(nextButton).toHaveAttribute('aria-pressed', 'true')
})

test('requires Clear before replacing a filled player cell', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const cellIndex = [...puzzle.givens].findIndex((value) => value === '0')
  const originalDigit = Number(puzzle.solution[cellIndex])
  const replacementDigit = originalDigit === 9 ? 1 : originalDigit + 1
  const cell = sudoku.cell(cellIndex)

  await sudoku.digitButton(originalDigit).click()
  await cell.click()
  await expect(cell).toHaveAttribute('data-cell-value', String(originalDigit))

  await sudoku.digitButton(replacementDigit).click()
  await cell.click()
  await expect(cell).toHaveAttribute('data-cell-value', String(originalDigit))
  await expect(cell).toHaveAttribute('aria-selected', 'true')
  await expect(sudoku.digitButton(originalDigit)).toHaveAttribute('aria-pressed', 'true')

  await cell.click()
  await expect(cell).toHaveAttribute('data-cell-value', String(originalDigit))
  await expect(cell).toHaveAttribute('aria-selected', 'false')
  await expect(page.locator('[data-number-match]')).toHaveCount(0)
  await expect(sudoku.digitButton(originalDigit)).toHaveAttribute('aria-pressed', 'false')
  await sudoku.digitButton(replacementDigit).click()
  await expect(cell).toHaveAttribute('data-cell-value', String(originalDigit))
  await expect(cell).toHaveAttribute('aria-selected', 'false')

  await cell.click()
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(cell).toHaveAttribute('data-cell-value', '0')
  await sudoku.digitButton(replacementDigit).click()
  await cell.click()
  await expect(cell).toHaveAttribute('data-cell-value', String(replacementDigit))
})

test('Clear removes the last number-first entry', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const cellIndex = [...puzzle.givens].findIndex((value) => value === '0')
  const digit = Number(puzzle.solution[cellIndex])
  const cell = sudoku.cell(cellIndex)
  const clear = page.getByRole('button', { name: 'Clear' })

  await expect(clear).toBeDisabled()
  await sudoku.digitButton(digit).click()
  await cell.click()
  await expect(cell).toHaveAttribute('data-cell-value', String(digit))
  await expect(cell).toHaveAttribute('aria-selected', 'false')
  await expect(clear).toBeEnabled()

  await clear.click()

  await expect(cell).toHaveAttribute('data-cell-value', '0')
  await expect(clear).toBeDisabled()
})

test('clicking outside the grid and number pad clears selection and highlights', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await sudoku.fillQuickNotes()
  const digit = await sudoku.selectDigitWithCandidateAndValue()
  await expect(page.locator('[data-number-match]')).not.toHaveCount(0)

  await page.getByText('0 mistakes', { exact: true }).click()

  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('[data-number-match]')).toHaveCount(0)
  await expect(page.locator('[aria-selected="true"]')).toHaveCount(0)
})

test('remaining counts decrease only for correct placements', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const digit = [...puzzle.solution]
    .map(Number)
    .find((candidate) => [...puzzle.solution].filter((value, index) => Number(value) === candidate && Number(puzzle.givens[index]) === 0).length >= 2)!
  const correctCell = [...puzzle.solution].findIndex(
    (value, index) => Number(value) === digit && Number(puzzle.givens[index]) === 0,
  )
  const wrongCell = [...puzzle.solution].findIndex(
    (value, index) => Number(value) !== digit && Number(puzzle.givens[index]) === 0,
  )
  const digitButton = sudoku.digitButton(digit)
  const initialRemaining = Number(await digitButton.getAttribute('data-remaining'))

  await digitButton.click()
  await sudoku.cell(correctCell).click()
  await expect(digitButton).toHaveAttribute('data-remaining', String(initialRemaining - 1))
  await sudoku.cell(wrongCell).click()
  await expect(digitButton).toHaveAttribute('data-remaining', String(initialRemaining - 1))
})

test('dims completed digits, advances, and keeps them selectable', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const remainingDigits = new Set(
    [...puzzle.solution]
      .map((value, index) => ({ digit: Number(value), given: Number(puzzle.givens[index]) }))
      .filter((cell) => cell.given === 0)
      .map((cell) => cell.digit),
  )
  const digit = [...remainingDigits][0]
  const targetCells = [...puzzle.solution]
    .map((value, index) => ({ digit: Number(value), given: Number(puzzle.givens[index]), index }))
    .filter((cell) => cell.digit === digit && cell.given === 0)
    .map((cell) => cell.index)
  let nextDigit = digit
  for (let offset = 1; offset <= 9; offset += 1) {
    const candidate = ((digit - 1 + offset) % 9) + 1
    if (remainingDigits.has(candidate)) { nextDigit = candidate; break }
  }

  await sudoku.digitButton(digit).click()
  for (const cellIndex of targetCells) await sudoku.cell(cellIndex).click()

  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-pressed', 'false')
  await expect(sudoku.digitButton(digit)).toHaveAttribute('data-complete', 'true')
  await expect(sudoku.digitButton(digit)).toHaveAttribute('data-remaining', '0')
  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-label', `${digit}, complete`)
  await expect(sudoku.digitButton(digit)).toHaveCSS('opacity', '0.62')
  await expect(sudoku.digitButton(nextDigit)).toHaveAttribute('aria-pressed', 'true')

  await sudoku.digitButton(digit).click()

  await expect(sudoku.digitButton(digit)).toHaveAttribute('aria-pressed', 'true')
  await expect(sudoku.digitButton(digit)).toHaveCSS('opacity', '1')
  await expect(page.locator('[data-number-match="value"]')).toHaveCount(9)
})