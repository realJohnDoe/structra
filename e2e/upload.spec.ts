import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const flask = { name: 'flask.graph.json', mimeType: 'application/json', buffer: readFileSync('examples/flask.graph.json') }

const menu = (page: Page) => page.getByRole('combobox', { name: 'Example Repo' })
const root = (page: Page) => page.getByTestId('icicle').getByRole('button').first()

const openButton = (page: Page) => page.getByRole('button', { name: 'Open your own repo' })
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Open your own repo' })
const chooseButton = (page: Page) => dialog(page).getByRole('button', { name: 'Choose file' })

/** Drops a file on the page the way a browser does when one is dragged in from the desktop. */
async function dropFile(page: Page, file: { name: string; text: string }, target = 'main') {
  const dataTransfer = await page.evaluateHandle(({ name, text }) => {
    const dt = new DataTransfer()
    dt.items.add(new File([text], name, { type: 'application/json' }))
    return dt
  }, file)
  await page.dispatchEvent(target, 'dragover', { dataTransfer })
  await page.dispatchEvent(target, 'drop', { dataTransfer })
}

test.beforeEach(async ({ page }) => {
  await page.goto('./?repo=requests&lambda=0.45')
  await expect(root(page)).toHaveAccessibleName('All 37 files')
})

test('"Choose file" in the dialog uploads a Graph File and shows it like an Example Repo', async ({ page }) => {
  await openButton(page).click()
  await expect(chooseButton(page)).toBeFocused()
  const chooser = page.waitForEvent('filechooser')
  await chooseButton(page).click()
  await (await chooser).setFiles(flask)
  await expect(dialog(page)).toBeHidden()

  await expect(root(page)).toHaveAccessibleName('All 83 files')
  await expect(page.getByTestId('summary')).toHaveText('12 groups · depth 5')
  await expect(menu(page).locator('option:checked')).toHaveText('pallets/flask (your file)')
  await expect(page).toHaveURL(/\?lambda=0\.45$/)
})

test('dropping a Graph File anywhere on the page uploads it', async ({ page }) => {
  await dropFile(page, { name: 'flask.graph.json', text: flask.buffer.toString('utf8') })
  await expect(root(page)).toHaveAccessibleName('All 83 files')

  // The slider works on the upload as on an Example Repo.
  const slider = page.getByRole('slider', { name: 'Balance λ' })
  await slider.focus()
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('summary')).toHaveText('8 groups · depth 4')
})

test('dropping a Graph File on the open dialog closes it and uploads the file', async ({ page }) => {
  await openButton(page).click()
  await dropFile(page, { name: 'flask.graph.json', text: flask.buffer.toString('utf8') }, 'dialog')
  await expect(dialog(page)).toBeHidden()
  await expect(root(page)).toHaveAccessibleName('All 83 files')
})

test('Escape closes the dialog and the focus returns to the button', async ({ page }) => {
  await openButton(page).press('Enter')
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(openButton(page)).toBeFocused()
})

test('each "Copy" button copies the commands shown above it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openButton(page).click()
  const blocks = dialog(page).locator('pre')
  const buttons = dialog(page).getByRole('button', { name: /^Copy/ })
  await expect(buttons).toHaveCount(await blocks.count())
  for (let i = 0; i < (await blocks.count()); i++) {
    await buttons.nth(i).click()
    await expect(dialog(page).getByRole('status').nth(i)).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await blocks.nth(i).textContent())
  }
})

for (const width of [390, 360]) {
  test(`at ${width}px the header fits on one row, with the button's label in full`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 })
    const button = page.getByRole('button', { name: 'Open yours' })
    await expect(button).toBeInViewport({ ratio: 1 })
    expect(await button.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true)
    const [a, b] = [(await menu(page).boundingBox())!, (await button.boundingBox())!]
    expect(b.x).toBeGreaterThanOrEqual(a.x + a.width)
    expect(b.y).toBe(a.y)
  })
}

test('an invalid Graph File shows the schema error and the previous repo stays loaded', async ({ page }) => {
  const graph = JSON.parse(flask.buffer.toString('utf8'))
  graph.meta.version = 2
  await dropFile(page, { name: 'old.graph.json', text: JSON.stringify(graph) })

  const alert = page.getByRole('alert')
  await expect(alert).toContainText('old.graph.json')
  await expect(alert).toContainText('another structra version')
  await expect(alert).toContainText('/meta must NOT have additional properties')
  await expect(root(page)).toHaveAccessibleName('All 37 files')
  await expect(menu(page)).toHaveValue('requests')
})

test('a file that is not JSON is rejected the same way', async ({ page }) => {
  await openButton(page).click()
  const chooser = page.waitForEvent('filechooser')
  await chooseButton(page).click()
  await (await chooser).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })

  await expect(page.getByRole('alert')).toContainText('not a valid Graph File')
  await expect(root(page)).toHaveAccessibleName('All 37 files')
})

test('a failed Example Repo load says so and keeps the menu on the repo still shown', async ({ page }) => {
  await page.route(/django\.(graph|dendrogram)-.*\.js/, (r) => r.abort())
  await menu(page).selectOption({ label: 'django/django' })

  await expect(page.getByRole('alert')).toContainText('django/django')
  await expect(menu(page).locator('option:checked')).toHaveText('psf/requests')
  await expect(root(page)).toHaveAccessibleName('All 37 files')
  await expect(page).toHaveURL(/\?repo=requests/)
})
