// Capture de vrais écrans d'EZIO pour les Reels « écran » (render-screen.mjs).
// Usage : node shorts/capture-screens.mjs <capture.json> [--base http://localhost:3000] [--state state.json]
// Le JSON liste des prises : { name, path, scheme, height, setup?: "sql ou rien", rects: { nom: "sélecteur Playwright" } }.
// Chaque prise écrit shorts/screens/<name>.png (largeur 1080, la page entière sur une fenêtre haute)
// et shorts/screens/<name>.json (les rectangles nommés, en pixels de l'image), que render-screen.mjs relit.
// Les données viennent d'une base de démonstration (entreprise fictive) : jamais d'un vrai client sans accord.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const cfg = JSON.parse(fs.readFileSync(args[0], 'utf8'))
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d }
const BASE = opt('--base', 'http://localhost:3000'), STATE = opt('--state', null)
const DSF = 2.5, VW = 432
const font = (f) => fs.readFileSync(path.join(ROOT, 'assets', f)).toString('base64')
// les polices Google ne passent pas le bac à sable : on sert Geist depuis assets/, et on masque l'indicateur de Next
const CSS = `@font-face{font-family:'Geist';src:url(data:font/woff2;base64,${font('Geist-Variable.woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url(data:font/woff2;base64,${font('GeistMono-Variable.woff2')}) format('woff2');font-weight:100 900}
nextjs-portal{display:none!important}*{caret-color:transparent!important}`
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const outDir = path.join(ROOT, 'shorts', 'screens'); fs.mkdirSync(outDir, { recursive: true })
for (const shot of cfg.shots) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: shot.height || 3200 }, deviceScaleFactor: DSF, locale: 'fr-FR', colorScheme: shot.scheme || 'dark', ...(STATE ? { storageState: STATE } : {}) })
  await ctx.addInitScript((c) => { const add = () => { const s = document.createElement('style'); s.textContent = c; document.head.appendChild(s) }; document.head ? add() : document.addEventListener('DOMContentLoaded', add) }, CSS)
  const page = await ctx.newPage()
  await page.goto(/^(file|https?):/.test(shot.path) ? shot.path : BASE + shot.path, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForTimeout(shot.wait || 2500)
  for (const js of shot.eval || []) await page.evaluate(js)
  const rects = {}
  for (const [name, sel] of Object.entries(shot.rects || {})) {
    const b = await page.locator(sel).first().boundingBox().catch(() => null)
    if (!b) { console.warn(`  ${shot.name} : « ${name} » introuvable (${sel})`); continue }
    rects[name] = [b.x, b.y, b.width, b.height].map((v) => Math.round(v * DSF))
  }
  await page.screenshot({ path: path.join(outDir, shot.name + '.png') })
  fs.writeFileSync(path.join(outDir, shot.name + '.json'), JSON.stringify({ width: VW * DSF, height: (shot.height || 3200) * DSF, rects }, null, 1))
  console.log(`${shot.name} : ${Object.keys(rects).join(', ')}`)
  await ctx.close()
}
await browser.close()
