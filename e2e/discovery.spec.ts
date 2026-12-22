import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('discovery aids reveal structure without naming or applying a strategy', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('E-00001')
  await sudoku.fillQuickNotes()

  await sudoku.digitButton(1).click()
  await page.getByRole('button', { name: 'Discovery', exact: true }).click()
  const panel = page.locator('[data-discovery-panel]')
  await expect(panel).toBeVisible()
  await expect(panel).not.toContainText(/Wing|Pair|Single|Fish|Chain/)

  await panel.getByRole('button', { name: 'Strong links' }).click()
  let linkedDigit = 0
  for (let digit = 1; digit <= 9; digit += 1) {
    await sudoku.digitButton(digit).click()
    if (await page.locator('[data-strong-link]').count() > 0) {
      linkedDigit = digit
      break
    }
  }
  expect(linkedDigit).toBeGreaterThan(0)
  await expect(page.getByRole('img', { name: new RegExp(`strong links for candidate ${linkedDigit}`) })).toBeVisible()

  await panel.getByRole('button', { name: 'Pattern inspector' }).click()
  const firstCell = sudoku.cell(1)
  const secondCell = sudoku.cell(2)
  expect(await firstCell.getAttribute('data-cell-value')).toBe('0')
  expect(await secondCell.getAttribute('data-cell-value')).toBe('0')
  await firstCell.click()
  await secondCell.click()

  await expect(page.locator('[data-inspector-selected="true"]')).toHaveCount(2)
  await expect(panel.locator('[data-discovery-inspected-count]')).toHaveAttribute(
    'data-discovery-inspected-count',
    '2',
  )
  await expect(panel.locator('[data-discovery-union]')).not.toHaveAttribute(
    'data-discovery-union',
    '{}',
  )
  await expect(firstCell).toHaveAttribute('data-cell-value', '0')
  await expect(secondCell).toHaveAttribute('data-cell-value', '0')

  await expect(page.locator('[data-common-visibility="true"]')).not.toHaveCount(0)
  await expect(panel.locator('[data-discovery-common-count]')).not.toHaveAttribute(
    'data-discovery-common-count',
    '0',
  )

  const doubles = panel.getByRole('button', { name: 'Doubles' })
  const triples = panel.getByRole('button', { name: 'Triples' })
  await doubles.click()
  await triples.click()
  await expect(doubles).toHaveAttribute('aria-pressed', 'true')
  await expect(triples).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Discovery', exact: true }).click()
  await expect(panel).not.toBeVisible()
  await expect(page.locator('[data-inspector-selected="true"]')).toHaveCount(0)
  await expect(page.locator('[data-common-visibility="true"]')).toHaveCount(0)
  await expect(page.locator('[data-strong-link]')).toHaveCount(0)

  await page.getByRole('button', { name: 'Discovery' }).click()
  await expect(panel.getByRole('button', { name: 'Strong links' })).toHaveAttribute('aria-pressed', 'false')
  await expect(panel.getByRole('button', { name: 'Pattern inspector' })).toHaveAttribute('aria-pressed', 'false')
  await expect(doubles).toHaveAttribute('aria-pressed', 'false')
  await expect(triples).toHaveAttribute('aria-pressed', 'false')
})

test('colors selected candidates with persistent undoable markup', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('E-00001')
  await sudoku.fillQuickNotes()
  const digit = await sudoku.selectDigitWithCandidateAndValue()
  const candidateCell = page.locator('[data-number-match="candidate"]').first()
  const cellIndex = Number(await candidateCell.getAttribute('data-cell-index'))
  const cell = sudoku.cell(cellIndex)
  const candidate = cell.locator(`[data-note-digit="${digit}"]`)

  await page.getByRole('button', { name: 'Discovery', exact: true }).click()
  const panel = page.locator('[data-discovery-panel]')
  await panel.getByRole('button', { name: 'Candidate colors' }).click()
  await expect(page.getByRole('group', { name: 'Candidate color palette' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cobalt candidate color' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await cell.click()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'cobalt')
  await expect(candidate).toHaveCSS('background-color', 'rgb(39, 93, 173)')

  await page.getByRole('button', { name: 'Green candidate color' }).click()
  await cell.click()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'green')
  await expect(candidate).toHaveCSS('background-color', 'rgb(45, 125, 93)')

  await cell.click()
  await expect(candidate).not.toHaveAttribute('data-candidate-color')

  await page.getByRole('button', { name: 'Yellow candidate color' }).click()
  await cell.click()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'yellow')
  await expect(candidate).toHaveCSS('background-color', 'rgb(242, 201, 76)')
  await expect(candidate).toHaveCSS('color', 'rgb(32, 36, 42)')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(candidate).not.toHaveAttribute('data-candidate-color')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'yellow')

  await sudoku.waitForSavedAttempt('E-00001')
  await page.reload()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'yellow')

  await page.getByRole('button', { name: 'Discovery', exact: true }).click()
  await page.getByRole('button', { name: 'Candidate colors' }).click()
  await page.getByRole('button', { name: 'Clear candidate colors' }).click()
  await expect(candidate).not.toHaveAttribute('data-candidate-color')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(candidate).toHaveAttribute('data-candidate-color', 'yellow')

  const candidateColors = page.getByRole('button', { name: 'Candidate colors', exact: true })
  const notes = page.getByRole('button', { name: 'Notes', exact: true })
  await page.keyboard.press('n')
  await expect(candidateColors).toHaveAttribute('aria-pressed', 'false')
  await expect(notes).toHaveAttribute('aria-pressed', 'true')
  await candidateColors.click()
  await expect(candidateColors).toHaveAttribute('aria-pressed', 'true')
  await expect(notes).toHaveAttribute('aria-pressed', 'false')
  await expect(candidate).toHaveAttribute('data-candidate-color', 'yellow')
})