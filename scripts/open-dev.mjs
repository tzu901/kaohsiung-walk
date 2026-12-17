import { chromium } from 'playwright'

// An isolated browser profile keeps extension-injected HTML out of hydration.
const browser = await chromium.launch({ channel: 'msedge', headless: false })
try {
  const page = await browser.newPage({ viewport: null })
  page.once('close', () => browser.close())
  await page.goto('http://127.0.0.1:3000/', { waitUntil: 'domcontentloaded' })
} catch (error) {
  await browser.close()
  console.error('請先執行 npm run dev，確認開發站位於 127.0.0.1:3000。')
  throw error
}
