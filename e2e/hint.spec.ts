import { expect, test, type Page } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

const MEDIUM_HINT_FIXTURES = [
  {
    givens: '390120000020006000400300005700000630040638010038000002900004003000800050000051064',
    solution: '397125486125486397486397125719542638542638719638719542951264873264873951873951264',
    effortScore: 134,
    hardestTechniqueId: 'x-wing',
    maximumChainDepth: 0,
    techniqueHistogram: { 'hidden-single': 19, 'block-elimination': 4, 'naked-pair': 2, 'x-wing': 1, 'naked-single': 33 },
    seed: '2000020260833',
  },
  {
    givens: '904100000006083504000009000007800000200605003000002600000900000802750300000006902',
    solution: '954167238716283594328549176567831429249675813183492657631928745892754361475316982',
    effortScore: 157,
    hardestTechniqueId: 'sashimi-x-wing',
    maximumChainDepth: 0,
    techniqueHistogram: { 'naked-single': 41, 'hidden-single': 14, 'block-elimination': 4, 'naked-pair': 1, 'hidden-pair': 1, 'finned-x-wing': 1, 'sashimi-x-wing': 2 },
    seed: '2000020260838',
  },
] as const

const XY_WING_HINT_FIXTURE = {
  givens: '586000200402005070070300000000610400760040028004058000000006010050100802003000756',
  solution: '586791234432865971179324685825617493761943528394258167248576319657139842913482756',
  effortScore: 150,
  hardestTechniqueId: 'xy-wing',
  maximumChainDepth: 0,
  techniqueHistogram: { 'naked-single': 20, 'hidden-single': 15, 'block-elimination': 4, 'finned-x-wing': 1, 'sashimi-x-wing': 1, 'xy-wing': 1 },
  seed: '20260824001',
} as const

async function useMediumHintFixtures(page: Page): Promise<void> {
  await page.route('**/catalog/medium/page-1.json', (route) => route.fulfill({
    json: { difficulty: 'medium', page: 1, puzzles: MEDIUM_HINT_FIXTURES },
  }))
}

async function openRevealedHint(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await page.getByRole('button', { name: 'Show hint' }).click()
}

test('detailed hint previews a named technique and applies only on confirmation', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await expect(page.getByRole('heading', { name: 'Naked Single' })).toBeVisible()
  await expect(page.locator('[data-hint-summary]')).toContainText(
    'A cell has only one legal candidate.',
  )
  await expect(page.locator('[data-hint-explanation]')).toContainText(
    'Place the sole candidate after row, column, and box exclusions.',
  )
  await expect(page.getByLabel('1 hints')).toBeVisible()
  await expect(page.locator('[data-hint-premise="true"]')).toHaveCount(0)
  await expect(page.locator('[data-hint-target="true"]')).toHaveCount(0)
  await expect(page.locator('[data-hint-pivot="true"]')).toHaveCount(0)
  await expect(page.locator('[data-hint-elimination="true"]')).toHaveCount(0)
  await expect(page.locator('[data-hint-details]')).toHaveCount(0)
  await expect(page.locator('[data-hint-evidence]')).toHaveCount(0)
  await expect(page.locator('[data-hint-conclusion-detail]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Apply / })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show hint' }).click()

  const applyButton = page.getByRole('button', { name: /^Apply / })
  const target = page.locator('[data-hint-target="true"]')
  const premise = page.locator('[data-hint-premise="true"]:not([data-hint-target="true"])').first()
  const targetCellIndex = Number(await target.getAttribute('data-cell-index'))
  const targetCell = sudoku.cell(targetCellIndex)
  const targetTextBefore = await targetCell.textContent()
  const targetRow = Math.floor(targetCellIndex / 9) + 1
  const targetColumn = (targetCellIndex % 9) + 1
  const targetCoordinate = `r${targetRow}c${targetColumn}`

  await expect(applyButton).toBeVisible()
  await expect(premise).toHaveCSS('background-color', 'rgb(223, 242, 233)')
  await expect(premise).toHaveCSS('box-shadow', 'none')
  await expect(target).toHaveCSS('background-color', 'rgb(255, 241, 189)')
  await expect(target).toHaveCSS('box-shadow', 'none')
  await expect(targetCell).toHaveText(targetTextBefore ?? '')
  await expect(page.locator('[data-hint-details]')).toBeVisible()
  await expect(page.locator('[data-hint-details] > *')).toHaveCount(2)
  await expect(page.locator('[data-hint-details] > *').nth(0)).toContainText('Why this works')
  await expect(page.locator('[data-hint-details] > *').nth(1)).toContainText('Result')
  await expect(page.locator('[data-hint-strategy-insight]')).toContainText(
    'A cell has only one legal candidate.',
  )
  await expect(page.locator('[data-hint-strategy-rule]')).toContainText(
    'Place the sole candidate after row, column, and box exclusions.',
  )
  await expect(page.getByRole('link', { name: 'Lesson 1 · entry' })).toHaveAttribute(
    'href',
    '#/lessons/naked-single',
  )
  await expect(page.locator('[data-hint-evidence]')).not.toHaveCount(0)
  const value = (await applyButton.textContent())!.replace('Apply ', '')
  await expect(page.locator(`[data-hint-conclusion-detail="${targetCoordinate}"]`)).toContainText(
    `${targetCoordinate} {${value}} -> ${value}`,
  )
  await applyButton.click()

  await expect(page.getByRole('heading', { name: 'Naked Single' })).not.toBeVisible()
  await expect(targetCell).toHaveText(value)
  await expect(page.getByText('1 hints', { exact: true })).toBeVisible()
})

test('incorrect entries stay unidentified until Show hint is clicked', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const puzzle = await sudoku.readCatalogPuzzle()
  const cellIndex = [...puzzle.givens].findIndex((given, index) =>
    given === '0' && puzzle.solution[index] !== '1',
  )
  await sudoku.cell(cellIndex).click()
  await sudoku.digitButton(1).click()

  await page.getByRole('button', { name: 'Detailed hint' }).click()

  await expect(page.locator('[data-hint-technique]')).toHaveText('Incorrect Entry')
  await expect(page.locator('[data-hint-target="true"]')).toHaveCount(0)
  await expect(page.locator('[data-hint-conclusion-detail]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Apply / })).toHaveCount(0)

  await page.getByRole('button', { name: 'Show hint' }).click()

  await expect(page.locator('[data-hint-target="true"]')).toHaveAttribute(
    'data-cell-index',
    String(cellIndex),
  )
  await expect(page.locator('[data-hint-conclusion-detail]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Apply / })).toBeVisible()
})

test('a Hard hint describes and resolves exactly one number', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('H-00002')
  await sudoku.fillQuickNotes()
  const valuesBefore = await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )

  await page.getByRole('button', { name: 'Detailed hint' }).click()
  const technique = page.locator('[data-hint-technique]')
  const explanation = page.locator('[data-hint-explanation]')

  await expect(technique).toHaveText(/^(Naked|Hidden) Single$/)
  await expect(technique).not.toContainText('→')
  await expect(explanation).not.toContainText('Locked Candidates')
  await expect(explanation).not.toContainText('Naked Triple')
  expect(await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )).toEqual(valuesBefore)

  await page.getByRole('button', { name: 'Show hint' }).click()
  const target = page.locator('[data-hint-target="true"]')
  const targetCellIndex = Number(await target.getAttribute('data-cell-index'))
  await page.getByRole('button', { name: /^Apply / }).click()
  const valuesAfter = await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )
  const changedCells = valuesAfter
    .map((value, cellIndex) => value === valuesBefore[cellIndex] ? -1 : cellIndex)
    .filter((cellIndex) => cellIndex >= 0)

  expect(changedCells).toEqual([targetCellIndex])
  expect(valuesBefore[targetCellIndex]).toBe('0')
  expect(valuesAfter[targetCellIndex]).not.toBe('0')
})

test('X-Wing, Naked Pair, and Hidden Single are three separate hints', async ({ page }) => {
  await useMediumHintFixtures(page)
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00001')
  await sudoku.fillQuickNotes()

  for (let hintIndex = 0; hintIndex < 14; hintIndex += 1) {
    await openRevealedHint(page)
    await page.getByRole('button', { name: /^Apply / }).click()
    await expect(page.locator('[data-hint-panel]')).not.toBeVisible()
  }

  const valuesBeforeXWing = await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )
  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await expect(page.locator('[data-hint-technique]')).toHaveText('X-Wing')
  await page.getByRole('button', { name: 'Show hint' }).click()
  await expect(page.locator('[data-hint-elimination="true"]')).toHaveCount(3)
  await page.getByRole('button', { name: 'Apply 3 eliminations' }).click()
  expect(await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )).toEqual(valuesBeforeXWing)

  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await expect(page.locator('[data-hint-technique]')).toHaveText('Naked Pair')
  await page.getByRole('button', { name: 'Show hint' }).click()
  await expect(page.locator('[data-hint-elimination="true"]')).toHaveCount(5)
  await page.getByRole('button', { name: 'Apply 5 eliminations' }).click()
  expect(await page.locator('[data-cell-value]').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-cell-value')),
  )).toEqual(valuesBeforeXWing)

  await page.getByRole('button', { name: 'Detailed hint' }).click()
  await expect(page.locator('[data-hint-technique]')).toHaveText('Hidden Single')
  await page.getByRole('button', { name: 'Show hint' }).click()
  await expect(page.getByRole('button', { name: 'Apply 5', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Apply 5', exact: true }).click()
  await expect(sudoku.cell(55)).toHaveAttribute('data-cell-value', '5')
})

test('manual note removals are respected by the next hint', async ({ page }) => {
  await useMediumHintFixtures(page)
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00002')
  const targetValues = [...'954167238006283594328549000007800020200605803080002600000928000892750300000006982'].map(Number)

  for (let digit = 1; digit <= 9; digit += 1) {
    const cells = targetValues
      .map((value, cellIndex) => ({ value, cellIndex }))
      .filter(({ value }) => value === digit)
    for (const { cellIndex } of cells) {
      if (targetValues[cellIndex] !== 0 && await sudoku.cell(cellIndex).getAttribute('data-cell-value') === '0') {
        const digitButton = sudoku.digitButton(digit)
        if (await digitButton.getAttribute('aria-pressed') !== 'true') {
          await digitButton.click()
        }
        await sudoku.cell(cellIndex).click()
      }
    }
  }

  await sudoku.fillQuickNotes()
  await sudoku.digitButton(6).click()
  await page.getByRole('button', { name: 'Notes', exact: true }).click()
  await sudoku.cell(61).click()
  await sudoku.cell(62).click()
  await openRevealedHint(page)

  await expect(sudoku.cell(61).locator('[data-note-digit="6"]')).not.toHaveAttribute('data-hint-elimination', 'true')
  await expect(sudoku.cell(62).locator('[data-note-digit="6"]')).not.toHaveAttribute('data-hint-elimination', 'true')
  await expect(sudoku.cell(73).locator('[data-note-digit="3"]')).toHaveAttribute('data-hint-elimination', 'true')
  await expect(sudoku.cell(74).locator('[data-note-digit="3"]')).toHaveAttribute('data-hint-elimination', 'true')
})

test('Detailed hint button toggles the hint panel', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const button = page.getByRole('button', { name: 'Detailed hint' })

  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByLabel('0 hints')).toBeVisible()
  await button.click()
  await expect(page.locator('[data-hint-panel]')).toBeVisible()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('1 hints')).toBeVisible()

  await button.click()
  await expect(page.locator('[data-hint-panel]')).not.toBeVisible()
  await expect(button).toHaveAttribute('aria-pressed', 'false')

  await button.click()
  await expect(page.locator('[data-hint-panel]')).toBeVisible()
  await expect(page.getByLabel('1 hints')).toBeVisible()
  await page.getByRole('button', { name: 'Show hint' }).click()
  await page.getByRole('button', { name: /^Apply / }).click()
  await expect(page.getByLabel('1 hints')).toBeVisible()
})

test('highlights the XY-Wing pivot separately from both wings', async ({ page }) => {
  await page.route('**/catalog/medium/page-1.json', (route) => route.fulfill({
    json: { difficulty: 'medium', page: 1, puzzles: [XY_WING_HINT_FIXTURE] },
  }))
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00001')

  for (let stepIndex = 0; stepIndex <= 18; stepIndex += 1) {
    await page.getByRole('button', { name: 'Detailed hint' }).click()
    if (await page.locator('[data-hint-technique]').textContent() === 'XY-Wing') break
    await page.getByRole('button', { name: 'Show hint' }).click()
    await page.getByRole('button', { name: /^Apply / }).click()
  }

  await expect(page.locator('[data-hint-technique]')).toHaveText('XY-Wing')
  await page.getByRole('button', { name: 'Show hint' }).click()
  const pivot = page.locator('[data-hint-pivot="true"]')
  await expect(pivot).toHaveCount(1)
  await expect(pivot).toHaveAttribute('data-cell-index', '3')
  await expect(pivot).toHaveAttribute('data-hint-premise', 'true')
  await expect(pivot).toHaveCSS('background-color', 'rgb(228, 238, 251)')
  await expect(pivot).toHaveCSS('box-shadow', /rgb\(39, 93, 173\).*3px.*inset/)
  await expect(page.locator('[data-hint-premise="true"][data-hint-pivot="false"]')).toHaveCount(2)
})