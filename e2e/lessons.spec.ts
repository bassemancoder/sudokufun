import { expect, test } from '@playwright/test'
import { TechniqueRegistry } from '@sudokufun/core/logic'

const LESSON_COUNT = new TechniqueRegistry().getAll().length

test('lists all supported lessons and opens a sourced detail page', async ({ page }) => {
  await page.goto('./#/lessons')

  await expect(page.getByRole('heading', { name: 'Lessons' })).toBeVisible()
  const lessons = page.locator('[data-technique-id]')
  await expect(lessons).toHaveCount(LESSON_COUNT)
  await expect(page.getByRole('heading', { name: 'Basic Methods' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Master Methods' })).toBeVisible()

  await page.locator('[data-technique-id="almost-locked-set"]').click()

  await expect(page).toHaveURL(/#\/lessons\/almost-locked-set$/)
  await expect(page.getByRole('heading', { name: 'Almost Locked Set', exact: true })).toBeVisible()
  const source = page.getByRole('link', { name: 'HoDoKu solving guide' })
  await expect(source).toHaveAttribute('href', 'https://hodoku.sourceforge.net/en/tech_als.php#axz')
  await expect(source).toHaveAttribute('target', '_blank')
})

test('redirects an unknown lesson to the lesson library', async ({ page }) => {
  await page.goto('./#/lessons/not-a-technique')

  await expect(page).toHaveURL(/#\/lessons$/)
  await expect(page.locator('[data-technique-id]')).toHaveCount(LESSON_COUNT)
})

test('renders a complete highlighted visual for every lesson', async ({ page }) => {
  await page.goto('./#/lessons')
  const techniqueIds = await page.locator('[data-technique-id]').evaluateAll((links) =>
    links.map((link) => link.getAttribute('data-technique-id')).filter(Boolean),
  )

  expect(techniqueIds).toHaveLength(LESSON_COUNT)
  for (const techniqueId of techniqueIds) {
    await page.goto(`./#/lessons/${techniqueId}`)
    const diagram = page.locator('[data-lesson-diagram]')
    const board = diagram.getByRole('img')
    await expect(diagram).toBeVisible()
    await expect(board.locator('[data-lesson-cell]')).toHaveCount(81)
    expect(await board.locator('[data-example-cell]').count()).toBeGreaterThan(0)
    expect(await board.locator('[data-example-role="result"]').count()).toBeGreaterThan(0)
    expect(await board.boundingBox()).toMatchObject({ width: expect.any(Number), height: expect.any(Number) })
    expect(await page.evaluate(() => document.body.scrollWidth <= document.body.clientWidth)).toBe(true)
  }
})
