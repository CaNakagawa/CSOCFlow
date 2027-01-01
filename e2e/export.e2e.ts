import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open example case' }).click()
  await page.getByRole('button', { name: 'Canvas tools', exact: true }).click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
})

test('the share menu stays clickable beside a scrolling rail and Escape restores focus', async ({
  page,
}) => {
  const rail = page.getByRole('toolbar', { name: 'Canvas tools' })
  expect(await rail.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  const menu = page.getByRole('menu', { name: 'Share' })
  await expect(menu).toBeInViewport({ ratio: 1 })
  const timeline = menu.getByRole('button', { name: 'Timeline only' })
  await timeline.click()
  await expect(timeline).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(rail.getByRole('button', { name: 'Share' })).toBeFocused()
})

for (const model of ['Timeline only', 'Canvas and timeline', 'Executive report']) {
  test(`${model} downloads a JPEG`, async ({ page }) => {
    const menu = page.getByRole('menu', { name: 'Share' })
    await menu.getByRole('button', { name: model, exact: true }).click()
    const downloaded = page.waitForEvent('download')
    await menu.getByRole('menuitem', { name: 'JPG image' }).click()
    const file = await downloaded
    expect(file.suggestedFilename()).toMatch(/\.jpg$/)
    const bytes = await readFile((await file.path())!)
    expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
  })
}
