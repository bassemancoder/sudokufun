import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('uses exact cell-border widths for ordinary and box separators', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()

  const measurements = await page.locator('[aria-label="Sudoku board"]').evaluate((board) => {
    const cells = [...board.querySelectorAll<HTMLElement>('[role="gridcell"]')]
    return {
      ordinaryHorizontal: getComputedStyle(cells[54]).borderBottomWidth,
      ordinaryHorizontalLast: getComputedStyle(cells[63]).borderBottomWidth,
      boxHorizontalFirst: getComputedStyle(cells[18]).borderBottomWidth,
      boxHorizontalSecond: getComputedStyle(cells[45]).borderBottomWidth,
      ordinaryVertical: getComputedStyle(cells[0]).borderRightWidth,
      boxVerticalFirst: getComputedStyle(cells[2]).borderRightWidth,
      boxVerticalSecond: getComputedStyle(cells[5]).borderRightWidth,
      outerColumn: getComputedStyle(cells[8]).borderRightWidth,
      outerRow: getComputedStyle(cells[72]).borderBottomWidth,
    }
  })

  expect(measurements.ordinaryHorizontal).toBe('1px')
  expect(measurements.ordinaryHorizontalLast).toBe('1px')
  expect(measurements.boxHorizontalFirst).toBe('2px')
  expect(measurements.boxHorizontalSecond).toBe('2px')
  expect(measurements.ordinaryVertical).toBe('1px')
  expect(measurements.boxVerticalFirst).toBe('2px')
  expect(measurements.boxVerticalSecond).toBe('2px')
  expect(measurements.outerColumn).toBe('0px')
  expect(measurements.outerRow).toBe('0px')
})

test('keeps dense candidate rows equal under enlarged mobile text', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 700 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00007')
  await sudoku.fillQuickNotes()
  await page.addStyleTag({ content: '[role="gridcell"] { font-size: 52px !important; }' })

  const measurements = await page.getByRole('grid', { name: 'Sudoku board' }).evaluate((board) => {
    const boardBox = board.getBoundingClientRect()
    const cells = [...board.querySelectorAll<HTMLElement>('[role="gridcell"]')]
    const rows = Array.from({ length: 9 }, (_, row) =>
      cells[row * 9].getBoundingClientRect(),
    )
    return {
      boardTop: boardBox.top,
      boardBottom: boardBox.bottom,
      rowHeights: rows.map((row) => row.height),
      firstRowTop: rows[0].top,
      lastRowBottom: rows[8].bottom,
    }
  })

  expect(Math.max(...measurements.rowHeights) - Math.min(...measurements.rowHeights)).toBeLessThanOrEqual(1)
  expect(measurements.firstRowTop).toBeGreaterThanOrEqual(measurements.boardTop)
  expect(measurements.lastRowBottom).toBeLessThanOrEqual(measurements.boardBottom)
})

test('places notes and history tools in one row beneath the number pad', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()

  const numberPad = await page.getByLabel('Number pad').boundingBox()
  const notes = await page.getByRole('button', { name: 'Notes', exact: true }).boundingBox()
  const quickNotes = await page.getByRole('button', { name: 'Quick notes' }).boundingBox()
  const undo = await page.getByRole('button', { name: 'Undo' }).boundingBox()
  const redo = await page.getByRole('button', { name: 'Redo' }).boundingBox()
  const reset = await page.getByRole('button', { name: 'Reset' }).boundingBox()

  expect(numberPad).not.toBeNull()
  expect(notes).not.toBeNull()
  expect(quickNotes).not.toBeNull()
  expect(undo).not.toBeNull()
  expect(redo).not.toBeNull()
  expect(reset).not.toBeNull()
  expect(notes!.y - (numberPad!.y + numberPad!.height)).toBeLessThanOrEqual(8)
  expect([quickNotes, undo, redo, reset].every((box) => box!.y === notes!.y)).toBe(true)
  expect(notes!.x).toBeGreaterThanOrEqual(numberPad!.x)
  expect(reset!.x + reset!.width).toBeLessThanOrEqual(numberPad!.x + numberPad!.width)
  const xPositions = [notes, quickNotes, undo, redo, reset].map((box) => box!.x)
  expect(xPositions).toEqual([...xPositions].sort((first, second) => first - second))
})

test('fits primary solve controls in a 400 by 600 viewport', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 600 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()

  await expect(page.getByRole('banner')).not.toBeVisible()
  const board = await page.getByRole('grid', { name: 'Sudoku board' }).boundingBox()
  const numberPad = await page.getByLabel('Number pad').boundingBox()
  const noteTools = await page.getByLabel('Note tools').boundingBox()

  expect(board).not.toBeNull()
  expect(numberPad).not.toBeNull()
  expect(noteTools).not.toBeNull()
  expect(board!.width).toBeGreaterThanOrEqual(380)
  expect(noteTools!.y + noteTools!.height).toBeLessThanOrEqual(600)
  expect(await page.evaluate(() => document.body.scrollWidth <= document.body.clientWidth)).toBe(true)
})

test('does not create blank mobile scroll space after reload', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00024')
  await page.reload()
  await expect(page.getByRole('grid', { name: 'Sudoku board' })).toBeVisible()

  const measurements = await page.evaluate(() => ({
    appMinHeight: getComputedStyle(document.querySelector('[data-game-page]')!.parentElement!.parentElement!).minHeight,
    bodyScrollHeight: document.body.scrollHeight,
    viewportHeight: window.innerHeight,
  }))
  expect(measurements.appMinHeight).toBe(`${measurements.viewportHeight}px`)
  expect(measurements.bodyScrollHeight).toBeLessThanOrEqual(measurements.viewportHeight)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('collapses mobile puzzle status into one row with a compact code', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 600 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00004')

  await expect(page.getByRole('heading', { name: 'M-00004' })).toContainText('M-4')
  const rowItems = await Promise.all([
    page.getByRole('link', { name: 'Puzzles' }).boundingBox(),
    page.getByRole('heading', { name: 'M-00004' }).boundingBox(),
    page.locator('[data-game-timer]').boundingBox(),
    page.getByTitle('Share puzzle').boundingBox(),
  ])
  const centers = rowItems.map((item) => item!.y + item!.height / 2)

  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(8)
})

test('keeps the full puzzle code on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle('M-00004')
  const heading = page.getByRole('heading', { name: 'M-00004' })

  await expect(heading.locator('span').first()).toBeVisible()
  await expect(heading.locator('span').first()).toHaveText('M-00004')
  await expect(heading.locator('span').last()).toBeHidden()
})

test('keeps solve actions in one ordered row on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 700 })
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const actions = page.getByRole('group', { name: 'Solve actions' })
  const buttons = [
    actions.getByRole('button', { name: 'Check' }),
    actions.getByRole('button', { name: 'Clear' }),
    actions.getByRole('button', { name: 'Detailed hint' }),
    actions.getByRole('button', { name: 'Discovery' }),
    actions.getByRole('button', { name: 'Solve', exact: true }),
  ]
  const boxes = await Promise.all(buttons.map((button) => button.boundingBox()))

  expect(boxes.every((box) => box !== null)).toBe(true)
  const centers = boxes.map((box) => box!.y + box!.height / 2)
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(2)
  expect(boxes.map((box) => box!.x)).toEqual([...boxes.map((box) => box!.x)].sort((a, b) => a - b))
  expect(boxes.at(-1)!.x + boxes.at(-1)!.width).toBeLessThanOrEqual(400)
})