import { expect, test } from '@playwright/test'
import { SudokuPage } from './SudokuPage'

test('updates only the timer on each one-second tick', async ({ page }) => {
  const sudoku = new SudokuPage(page)
  await sudoku.openPuzzle()
  const timer = page.locator('[data-game-timer]')
  const board = page.getByRole('grid', { name: 'Sudoku board' })
  const initialTime = await timer.textContent()
  const initialBox = await board.boundingBox()

  await board.evaluate((element) => {
    const testWindow = window as Window & {
      sudokuBoardMutationCount?: number
      sudokuBoardObserver?: MutationObserver
    }
    testWindow.sudokuBoardMutationCount = 0
    testWindow.sudokuBoardObserver = new MutationObserver((records) => {
      testWindow.sudokuBoardMutationCount! += records.length
    })
    testWindow.sudokuBoardObserver.observe(element, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    })
  })

  await expect.poll(() => timer.textContent(), { timeout: 3_000 }).not.toBe(initialTime)

  const mutationCount = await page.evaluate(() => {
    const testWindow = window as Window & {
      sudokuBoardMutationCount?: number
      sudokuBoardObserver?: MutationObserver
    }
    testWindow.sudokuBoardObserver?.disconnect()
    return testWindow.sudokuBoardMutationCount ?? -1
  })
  expect(mutationCount).toBe(0)
  expect(await board.boundingBox()).toEqual(initialBox)
})