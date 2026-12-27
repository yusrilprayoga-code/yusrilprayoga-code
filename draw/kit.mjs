// The look of every picture: colours, type, pixels, frames. Plain Node, nothing to install.
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL(name, import.meta.url))
const TYPE = JSON.parse(read('type.json'))
export const ICONS = JSON.parse(read('icons.json'))

/** The side of one drawn pixel. Four, so it stays whole on screens scaled to 125 % and 150 %. */
export const PX = 4

export const THEMES = {
  dark: { name: 'dark', panel: '#1a1815', line: '#3d3932', ink: '#efeadf', soft: '#b8b1a1', muted: '#968f84', yellow: '#ffd400', onYellow: '#161300' },
  light: { name: 'light', panel: '#fffdf8', line: '#cdc6b5', ink: '#1c1a16', soft: '#4c473e', muted: '#6b655a', yellow: '#ffd400', onYellow: '#161300' },
}

const n = v => String(Math.round(v * 100) / 100)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** An 8 × 8 Bayer matrix as numbers between 0 and 1: which dots of a tone get ink first. */
const BAYER = (() => {
  let m = [[0]]
  for (let s = 1; s < 8; s *= 2) m = Array.from({ length: 2 * s }, (_, y) => Array.from({ length: 2 * s }, (_, x) => 4 * m[y % s][x % s] + [[0, 2], [3, 1]][y < s ? 0 : 1][x < s ? 0 : 1]))
  return (x, y) => (m[y & 7][x & 7] + 0.5) / 64
})()
export { BAYER as bayer }

/** A drawing of w × h pixels: a dot wherever `ink(x, y)` (0 to 1) beats the pattern. */
export const dither = (w, h, ink) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => ink(x, y) > BAYER(x, y) ? '#' : '.').join(''))

/** The width of a line of text. */
export function measure(text, { font = 'grotesk', size = 16, track = 0 } = {}) {
  const f = TYPE[font]
  let w = 0
  const s = [...String(text)]
  s.forEach((ch, i) => { w += (f.glyphs[ch] ?? f.glyphs['?'])[0] + (f.kern?.[ch + s[i + 1]] ?? 0) + track * 1000 })
  return (w - track * 1000) * size / 1000
}

export class Picture {
  #glyphs = new Map()
  #body = []
  #css = []

  constructor(width, height, label, theme) {
    Object.assign(this, { width, height, label, theme })
  }

  add(svg) { this.#body.push(svg); return this }

  /** Rules that always hold; what moves belongs in `motion`, so it stays still for people who asked for less of it. */
  css(rules) { this.#css.push(rules); return this }
  motion(rules) { return this.css(`@media (prefers-reduced-motion:no-preference){${rules}}`) }

  /**
   * Text as outlines: a picture on GitHub cannot load a font. y is the baseline.
   * `each(i)` can wrap a letter: it returns [before, after].
   */
  text(text, x, y, { font = 'grotesk', size = 16, fill = this.theme.ink, align = 'left', track = 0, each } = {}) {
    const f = TYPE[font]
    const w = measure(text, { font, size, track })
    const s = [...String(text)]
    let at = 0
    const uses = s.map((ch, i) => {
      const [advance, d] = f.glyphs[ch] ?? f.glyphs['?']
      let out = ''
      if (d) {
        const id = font[0] + ch.codePointAt(0).toString(36)
        this.#glyphs.set(id, d)
        const [a, b] = each?.(i) ?? ['', '']
        out = `${a}<use href="#${id}" x="${n(at)}"/>${b}`
      }
      at += advance + (f.kern?.[ch + s[i + 1]] ?? 0) + track * 1000
      return out
    }).join('')
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2
    return this.add(`<g transform="translate(${n(left)} ${n(y)}) scale(${size / 1000})" fill="${fill}">${uses}</g>`)
  }

  /** Pixel art: rows of characters; `fill` is one colour for '#', or a colour for each character. */
  pixels(rows, x, y, { px = PX, fill = this.theme.ink } = {}) { return this.add(pixels(rows, x, y, { px, fill })) }

  /** A window with notched corners. */
  frame(x = 0, y = 0, w = this.width, h = this.height, { line = this.theme.line, fill = this.theme.panel } = {}) {
    const notched = (x, y, w, h) => `M${x + PX} ${y}h${w - 2 * PX}v${PX}h${PX}v${h - 2 * PX}h-${PX}v${PX}h-${w - 2 * PX}v-${PX}h-${PX}v-${h - 2 * PX}h${PX}z`
    return this.add(`<g shape-rendering="crispEdges"><path fill="${line}" d="${notched(x, y, w, h)}"/><path fill="${fill}" d="M${x + PX} ${y + PX}h${w - 2 * PX}v${h - 2 * PX}h-${w - 2 * PX}z"/></g>`)
  }

  toString() {
    const css = this.#css.length ? `<style>${this.#css.join('')}</style>` : ''
    const defs = this.#glyphs.size ? `<defs>${[...this.#glyphs].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('')}</defs>` : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.width}" height="${this.height}" viewBox="0 0 ${this.width} ${this.height}" role="img" aria-label="${esc(this.label)}"><title>${esc(this.label)}</title>${css}${defs}${this.#body.join('')}</svg>\n`
  }
}

/** Pixel art as one path per colour: neighbours in a row become one bar, equal bars below each other one block. */
export function pixels(rows, x, y, { px = PX, fill = '#000' } = {}) {
  const colours = typeof fill === 'string' ? { '#': fill } : fill
  const paths = Object.entries(colours).map(([key, colour]) => {
    const open = new Map() // bars that may grow downwards: 'start,length' → block
    const blocks = []
    rows.forEach((row, r) => {
      const seen = new Set()
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== key) continue
        let j = i
        while (row[j + 1] === key) j++
        const id = `${i},${j - i + 1}`
        seen.add(id)
        const b = open.get(id)
        if (b) b.h++
        else { const c = { x: i, y: r, w: j - i + 1, h: 1 }; open.set(id, c); blocks.push(c) }
        i = j
      }
      for (const id of open.keys()) if (!seen.has(id)) open.delete(id)
    })
    return blocks.length ? `<path fill="${colour}" d="${blocks.map(b => `M${b.x} ${b.y}h${b.w}v${b.h}h-${b.w}z`).join('')}"/>` : ''
  }).join('')
  return `<g transform="translate(${n(x)} ${n(y)})${px === 1 ? '' : ` scale(${px})`}" shape-rendering="crispEdges">${paths}</g>`
}
