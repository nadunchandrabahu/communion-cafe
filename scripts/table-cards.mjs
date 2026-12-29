// Makes a printable sheet of table cards: npm run table-cards -- https://your-site.com.au
import fs from 'node:fs'
import QR from 'qrcode'
import { TABLES } from '../shared/pricing.js'
import { lockup } from '../src/logo.js'
let site
try { site = new URL(process.argv[2]).origin } catch { console.error('Add your site address, like: npm run table-cards -- https://example.com'); process.exit(1) }
const { box, art } = lockup(false)
const logo = `<svg viewBox="${box}">${art}</svg>`
const cards = await Promise.all(Array.from({ length: TABLES }, async (_, i) => `<article>${logo}<div>${await QR.toString(`${site}/#/order?table=${i + 1}`, { type: 'svg', margin: 1, color: { dark: '#591a12', light: '#ffffff' } })}</div><h1>Table ${i + 1}</h1><p>Scan to order and pay. We’ll bring it over.</p></article>`))
fs.writeFileSync('table-cards.html', `<!doctype html><meta charset="utf-8"><title>Table cards</title><style>body{margin:0;font-family:system-ui;display:grid;grid-template-columns:1fr 1fr;gap:8mm;padding:8mm}article{break-inside:avoid;background:#aea165;color:#591a12;border-radius:6mm;padding:9mm;text-align:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}article>svg{width:86%;fill:currentColor}div{background:#fff;border-radius:4mm;padding:3mm;margin:6mm auto;width:48mm}h1{margin:0;font-size:9mm}p{margin:2mm 0 0;font-size:4.4mm}</style>${cards.join('')}`)
console.log(`Saved table-cards.html with ${TABLES} cards. Open it and print.`)
