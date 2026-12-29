import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
if (!url || !output) {
  console.error('Set CAPTURE_URL and CAPTURE_DIR.')
  process.exit(1)
}
try {
  new URL(url)
} catch {
  console.error(`Invalid CAPTURE_URL: ${url}`)
  process.exit(1)
}

const transient = message => Object.assign(new Error(message), { exitCode: 75 })
const runtime = join(process.env.HOME || '', '.local/share/omgithub-playwright')
let browser
let result = 0
try {
  const require = createRequire(join(runtime, 'package.json'))
  const { chromium } = require('playwright')
  const executablePath = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find(existsSync)
  if (!executablePath) throw transient('No installed Chromium browser executable was found.')
  browser = await chromium.launch({
    headless: true,
    executablePath,
    timeout: 30000,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  }).catch(error => { throw transient(`Browser launch failed: ${error.message}`) })
  mkdirSync(output, { recursive: true })

  for (const [name, width, height, mobile] of [
    ['desktop', 1440, 900, false],
    ['mobile', 390, 844, true]
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile
    }).catch(error => { throw transient(`Could not create ${name} page: ${error.message}`) })
    page.setDefaultTimeout(30000)
    const pageErrors = []
    const failedResponses = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === new URL(url).origin) {
        failedResponses.push(`${response.status()} ${response.url()}`)
      }
    })

    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      await page.close().catch(() => {})
      throw transient(`Navigation failed for ${name}: ${error.message}`)
    }
    if (!response?.ok()) {
      const status = response?.status()
      await page.close().catch(() => {})
      if (!response || [408, 429, 500, 502, 503, 504].includes(status)) {
        throw transient(`Temporary preview response while loading ${name}: HTTP ${status || 'unavailable'}`)
      }
      throw new Error(`Preview returned HTTP ${status} for ${name}.`)
    }

    await page.locator('#game').waitFor({ state: 'visible' })
    await page.locator('#menu').waitFor({ state: 'visible' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#game')
      if (!canvas || canvas.width < 2 || canvas.height < 2) return false
      const context = canvas.getContext('2d')
      if (!context) return false
      const pixels = [
        context.getImageData(Math.floor(canvas.width * .25), Math.floor(canvas.height * .25), 1, 1).data,
        context.getImageData(Math.floor(canvas.width * .5), Math.floor(canvas.height * .55), 1, 1).data,
        context.getImageData(Math.floor(canvas.width * .75), Math.floor(canvas.height * .8), 1, 1).data
      ]
      return pixels.every(pixel => pixel[3] > 0) && new Set(pixels.map(pixel => [...pixel].join(','))).size > 1
    }, { timeout: 15000 })
    await page.waitForTimeout(1000)

    if (pageErrors.length) throw new Error(`${name} page JavaScript error: ${pageErrors.join('; ')}`)
    if (failedResponses.length) throw new Error(`${name} failed to load same-origin resources: ${failedResponses.join('; ')}`)

    await page.screenshot({ path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000 }).catch(error => {
      if (!browser.isConnected()) throw transient(`Browser disconnected during ${name} capture.`)
      throw new Error(`Could not capture ${name} view: ${error.message}`)
    })
    console.log(`Captured rendered ${name} view at ${width}x${height}: ${join(output, `final-${name}.png`)}`)
    await page.close()
  }
} catch (error) {
  console.error(error)
  result = error.exitCode || 1
} finally {
  if (browser) {
    try {
      await browser.close()
    } catch (error) {
      console.error(`Browser cleanup failed: ${error.message}`)
      if (!result) result = 75
    }
  }
}
process.exitCode = result
