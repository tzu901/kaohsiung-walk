// Run against npm run dev. Simulate the reported DOM changes without installing extensions.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('#load')) return
      observer.disconnect()
      document.documentElement.setAttribute('data-immersive-translate-page-theme', 'light')
      document.body.setAttribute('bis_register', 'test')
      document.body.setAttribute('cz-shortcut-listen', 'true')
      document.body.setAttribute('__processed_1037bbcb-ad19-44a5-b2b7-467118934dc7__', 'true')
      const divs = [...document.querySelectorAll('div')]
      const tail = divs.slice(divs.indexOf(document.querySelector('#summary')))
      divs.filter(el => !tail.includes(el)).forEach(el => el.setAttribute('bis_skin_checked', '1'))
      // The extension can finish its scan after Next's initial cleanup.
      const late = new MutationObserver(() => {
        if (document.body.hasAttribute('bis_register')) return
        late.disconnect()
        document.body.setAttribute('cz-shortcut-listen', 'true')
        tail.forEach(el => el.setAttribute('bis_skin_checked', '1'))
        window.lateMarkers = tail.length
      })
      late.observe(document.body, { attributeFilter: ['bis_register'] })
    })
    observer.observe(document, { subtree: true, childList: true })
  })
  await page.goto('http://127.0.0.1:3000/')
  await page.waitForSelector('#welcome[open]')
  assert.deepEqual(errors, [])
  assert.equal(await page.locator('#view canvas').count(), 1)
  assert.equal(await page.locator('#curtain').getAttribute('bis_skin_checked'), '1')
  assert.equal(await page.locator('body').getAttribute('bis_register'), 'test')
  assert.ok(await page.evaluate(() => window.lateMarkers > 0))
  assert.equal(await page.locator('#summary').getAttribute('bis_skin_checked'), '1')
  assert.equal(await page.locator('body').getAttribute('cz-shortcut-listen'), 'true')
  // Extensions must be free to update their markers after hydration.
  assert.equal(await page.evaluate(async () => {
    const summary = document.querySelector('#summary')
    summary.setAttribute('bis_skin_checked', 'updated')
    await Promise.resolve()
    return summary.getAttribute('bis_skin_checked')
  }), 'updated')

  const results = await page.evaluate(() => {
    // Catch test events after the guard, before Next can display a test overlay.
    const passed = []
    const record = event => {
      passed.push(event.type)
      event.stopImmediatePropagation()
      event.preventDefault()
    }
    window.addEventListener('error', record, true)
    window.addEventListener('unhandledrejection', record, true)
    const extension = 'chrome-extension://nimlmejbmnecnaghgmbahmbaddhjbecg/executors/200.js'
    for (const filename of [extension, location.origin + '/main.js']) {
      const error = new TypeError("Cannot read properties of undefined (reading 'M_ID')")
      error.stack = error.message + '\n    at M (' + filename + ':1:761)'
      window.dispatchEvent(new ErrorEvent('error', { error, filename, cancelable: true }))
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
        promise: Promise.resolve(), reason: error, cancelable: true,
      }))
    }
    return passed
  })
  assert.deepEqual(results, ['error', 'unhandledrejection'])
  console.log('Hydration, marker restoration, extension filtering and app error propagation passed')
} finally {
  await browser.close()
}
