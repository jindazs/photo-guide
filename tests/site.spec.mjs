import {test, expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

test('local references', async () => {
  for (const file of ['index.html','assets/css/site.css','assets/js/site.js','sw.js','manifest.json']) {
    expect(await readFile(file,'utf8')).not.toMatch(/https?:\/\//i)
  }
})

for (const width of [320,375,390,430,1280]) {
  test('screens ' + width, async ({page,context}) => {
    await page.setViewportSize({width,height:800})
    await page.goto('./')
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex')
    await expect(page.locator('#chapters article')).toHaveCount(16)
    const nav = page.locator('nav')
    for (const colorScheme of ['light','dark']) {
      await page.emulateMedia({colorScheme})
      await expect(page.locator('body')).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(250, 245, 235)' : 'rgb(28, 33, 31)')
      for (const name of ['home','guide','checklist']) {
        const link = nav.locator('[href="#'+name+'"]')
        await link.click()
        await expect(link).toHaveAttribute('aria-current','page')
        if (name === 'guide') {
          const numbers = page.locator('h2 span')
          await expect(numbers).toHaveCount(7)
          for (const number of await numbers.all()) {
            const lines = await number.evaluate(el =>
              el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize))
            expect(lines).toBeLessThanOrEqual(1.6)
          }
          const images = page.locator('img')
          await expect(images).toHaveCount(25)
          for (const img of await images.all()) {
            await img.scrollIntoViewIfNeeded()
            await img.evaluate(i => i.decode())
            expect(await img.evaluate(i => i.naturalWidth > 0 && i.alt && i.loading === 'lazy')).toBeTruthy()
          }
        }
        await page.evaluate(() => scrollTo(0,0))
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
        expect(await page.evaluate(() => [...document.querySelectorAll('body,p,li,label,summary')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=16))).toBe(true)
        if (name === 'home') {
          const button = await page.locator('.second').boundingBox()
          expect(button.y + button.height).toBeLessThanOrEqual((await nav.boundingBox()).y)
        }
        const filename = name + '-' + width + (colorScheme === 'dark' ? '-dark' : '') + '.png'
        await page.screenshot({path:'test-results/screenshots/viewport/' + filename})
        // Anchor the fixed bar to the document end only for the stitched full-page capture.
        await page.screenshot({
          fullPage: true,
          style: 'nav {position:absolute;top:calc(100% - var(--nav))} body {position:relative;min-height:100vh}',
          path: 'test-results/screenshots/' + filename
        })
        await page.evaluate(() => scrollTo(0,document.body.scrollHeight))
        const bar = await nav.boundingBox()
        expect(bar.y+bar.height).toBe(800)
        const last = await page.locator('section:visible > :last-child').boundingBox()
        expect(last.y+last.height).toBeLessThanOrEqual(bar.y)
      }
    }
    const checks = page.getByRole('checkbox')
    await checks.first().check()
    await page.reload()
    await expect(checks.first()).toBeChecked()
    for (const input of await checks.all()) await input.check()
    await expect(page.locator('#status')).toContainText('準備完了')
    for (const accept of [false,true]) {
      page.once('dialog',d=>accept?d.accept():d.dismiss())
      await page.locator('#reset').click()
      await expect(page.locator('input:checked')).toHaveCount(accept?0:8)
    }
    await nav.getByText('ガイド').click()
    await expect(page.locator('#reading')).toBeVisible()
    await expect(page.locator('#reading')).toHaveJSProperty('value',0)
    await page.evaluate(()=>scrollBy(0,600))
    await expect.poll(()=>page.locator('#reading').evaluate(e=>e.value)).toBeGreaterThan(0)
    for (const open of [true,false]) {
      await page.locator('summary').click()
      await expect(page.locator('details')).toHaveJSProperty('open',open)
    }
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
    await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
    await context.setOffline(true)
    await page.reload()
    await expect(page.locator('article:visible')).toHaveCount(16)
    await page.locator('img').last().scrollIntoViewIfNeeded()
    await page.locator('img').last().evaluate(i=>i.decode())
    await nav.getByText('チェックリスト').click()
    await expect(checks).toHaveCount(8)
  })
}

test('storage unavailable', async ({page}) => {
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error()}}))
  await page.goto('./#checklist')
  await page.getByRole('checkbox').first().check()
  await expect(page.locator('#status')).toContainText('1 / 8')
})
