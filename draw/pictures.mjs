// The pictures that only change when profile.json does: the banner, the buttons, the tools, the scouting report, the song.
import { readFileSync } from 'node:fs'
import { ICONS, PX, Picture, measure } from './kit.mjs'

const PLAYER = JSON.parse(readFileSync(new URL('player.json', import.meta.url), 'utf8'))

const data = name => `data:image/webp;base64,${readFileSync(new URL(name, import.meta.url)).toString('base64')}`

// Films are sheets of pictures, row by row: one step goes along the columns, a slower one down the rows. `still` is the
// picture for people who asked for less motion.
/** The valley: one night (or one day) of 24 seconds. */
const SKY = { w: 210 * PX, h: 92 * PX, columns: 16, rows: 12, seconds: 24, still: 40 }
/** The desk: eight lines of code. */
const DESK = { w: 96 * PX, h: 62 * PX, columns: 8, rows: 6, seconds: 8, still: 4 }

function sheet(p, name, { w, h, columns, rows, seconds, still }) {
  p.css(`image{image-rendering:pixelated}.a{transform:translateX(-${still % columns * w}px)}.b{transform:translateY(-${Math.floor(still / columns) * h}px)}`)
  p.motion(`.a{animation:a ${Math.round(seconds / rows * 1e4) / 1e4}s steps(${columns}) infinite}.b{animation:b ${seconds}s steps(${rows}) infinite}`)
  p.css(`@keyframes a{from{transform:none}to{transform:translateX(-${columns * w}px)}}@keyframes b{from{transform:none}to{transform:translateY(-${rows * h}px)}}`)
  return p.add(`<svg width="${w}" height="${h}"><g class="b"><g class="a"><image href="${data(`${name}-${p.theme.name}.webp`)}" width="${columns * w}" height="${rows * h}"/></g></g></svg>`)
}

export const desk = theme => sheet(new Picture(DESK.w, DESK.h, 'Someone with headphones writes code at a desk; a cat sits at the window', theme), 'desk', DESK)

/** The floor of the valley, where the page ends. */
export const ground = theme => new Picture(210 * PX, 56 * PX, 'The floor of the same valley', theme)
  .css('image{image-rendering:pixelated}').add(`<image href="${data(`ground-${theme.name}.webp`)}" width="${210 * PX}" height="${56 * PX}"/>`)

export function banner(theme, profile) {
  const { w, h, seconds } = SKY
  const p = new Picture(w, h, `${profile.name}. ${profile.lines.join('. ')}.`, theme)
  sheet(p, 'sky', SKY)

  // the name, its last word on a stroke of the highlighter
  const type = { size: 94, track: -0.045 }
  const [first, last] = [profile.name.slice(0, -profile.highlight.length), profile.highlight]
  const pad = 0.14 * type.size, slant = 0.17
  const wFirst = measure(first, type) - (first ? 0.045 * type.size : 0), wLast = measure(last, type)
  const x = (w - wFirst - wLast - 2 * pad) / 2, y = 200
  const top = y - 0.735 * type.size, bottom = y + 0.12 * type.size, lean = (bottom - top) * slant
  const l = x + wFirst, r = l + wLast + 2 * pad
  p.add(`<path fill="${theme.yellow}" d="M${l + lean} ${top}H${r}L${r - lean} ${bottom}H${l}z"/>`)
  p.text(first, x, y, type).text(last, l + pad, y, { ...type, fill: theme.onYellow })

  // the lines below it: typed, held, wiped; then the next one
  const size = 30, step = size * 0.6, turn = seconds / profile.lines.length, base = 266
  const key = 0.055, wipe = 0.022, frames = [], pct = t => `${Math.round(t / seconds * 1e4) / 100}%`
  profile.lines.forEach((line, i) => {
    const count = [...line].length, from = i * turn + 0.3, gone = (i + 1) * turn - 0.25, left = (w - count * step) / 2
    // each letter sits in two groups: one shows it from the moment it is typed, one hides it from the moment it is wiped
    p.text(line, left, base, { font: 'mono', size, each: j => [`<g class="${i ? 'k' : 'k f'}" style="animation-delay:${(from + (j + 1) * key - seconds).toFixed(2)}s"><g class="q" style="animation-delay:${(gone - (j + 1) * wipe - seconds).toFixed(2)}s">`, '</g></g>'] })
    const at = n => `transform:translateX(${left + n * step}px)`, jump = 'animation-timing-function:step-end'
    frames.push(`${pct(i * turn)}{${at(0)};${jump}}${pct(from)}{${at(0)};animation-timing-function:steps(${count})}${pct(from + count * key)}{${at(count)};${jump}}${pct(gone - count * wipe)}{${at(count)};animation-timing-function:steps(${count})}${pct(gone)}{${at(0)};${jump}}`)
  })
  const w0 = [...profile.lines[0]].length * step
  p.css(`.k{opacity:0}.f{opacity:1}.c{transform:translateX(${(w + w0) / 2}px)}`)
  p.motion(`.k{animation:k ${seconds}s step-end infinite}.q{animation:q ${seconds}s step-end infinite}.c{animation:c ${seconds}s infinite}.d{animation:d 1s step-end infinite}`)
  p.css(`@keyframes k{0%{opacity:1}45%{opacity:0}}@keyframes q{0%{opacity:0}45%{opacity:1}}@keyframes d{0%{opacity:1}60%{opacity:0}}@keyframes c{${frames.join('')}100%{transform:translateX(${(w - w0) / 2}px)}}`)
  p.add(`<g class="c"><rect class="d" x="3" y="${base - 24}" width="16" height="30" fill="${theme.yellow}"/></g>`)
  return p
}

export function button(theme, { label, icon, main }) {
  const type = { size: 17 }, side = ICONS[icon].length * 2, ink = main ? theme.onYellow : theme.ink
  const w = Math.ceil((16 + side + 10 + measure(label, type) + 18) / PX) * PX, h = 44
  return new Picture(w, h, label, theme)
    .frame(0, 0, w, h, main ? { line: theme.yellow, fill: theme.yellow } : {})
    .pixels(ICONS[icon], 16, (h - side) / 2, { px: 2, fill: ink })
    .text(label, 16 + side + 10, 28, { ...type, fill: ink })
}

/** The tools as a chest of finds: a cursor walks from one to the next. */
export function stack(theme, { title, tools }) {
  const columns = 5, tile = { w: 80, h: 100 }, at = i => [8 + i % columns * tile.w, 52 + Math.floor(i / columns) * tile.h]
  const rows = Math.ceil(tools.length / columns), beat = 0.9
  const p = new Picture(416, 52 + rows * tile.h + 12, `${title}: ${tools.map(t => t[0]).join(', ')}`, theme).frame()
  p.text(title, 20, 36, { size: 19 })
  p.css('.t{opacity:0}.t0{opacity:1}@keyframes t{0%{opacity:1}' + (100 / tools.length).toFixed(3) + '%{opacity:0}}')
  p.motion(`.t{animation:t ${(tools.length * beat).toFixed(1)}s step-end infinite}`)
  const draw = ([label, icon], x, y, fill) => p.pixels(ICONS[icon], x + 8, y + 8, { fill }).text(label, x + tile.w / 2, y + 90, { font: 'mono', size: 12, fill, align: 'middle' })
  tools.forEach((tool, i) => {
    const [x, y] = at(i)
    draw(tool, x, y, theme.ink)
    p.add(`<g class="t t${i}" style="animation-delay:${((i - tools.length) * beat).toFixed(1)}s">`).frame(x, y, tile.w, tile.h, { line: theme.yellow, fill: theme.yellow })
    draw(tool, x, y, theme.onYellow)
    p.add('</g>')
  })
  for (let i = tools.length; i < rows * columns; i++) p.pixels(EMPTY, at(i)[0] + 8, at(i)[1] + 8, { fill: theme.line })
  return p
}
const EMPTY = ['##..##....##..##', '#..............#', '................', '................', '#..............#', '#..............#', '................', '................', '................', '................', '#..............#', '#..............#', '................', '................', '#..............#', '##..##....##..##']

/** Some drawings on top of each other, one shown at a time. */
function film(p, name, count, seconds, draw) {
  p.css(`.${name}{opacity:0}.${name}0{opacity:1}@keyframes ${name}{0%{opacity:1}${(100 / count).toFixed(3)}%{opacity:0}}`)
  p.motion(`.${name}{animation:${name} ${seconds}s step-end infinite}`)
  for (let i = 0; i < count; i++) {
    p.add(`<g class="${name} ${name}${i}" style="animation-delay:${((i / count - 1) * seconds).toFixed(3)}s">`)
    draw(i)
    p.add('</g>')
  }
}

const STAR = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '#.....#']

/** The player: a gold card with a winger on the run, and what the scouts say about them. */
export function player(theme, profile) {
  const { source, rating, position, attributes, playstyles } = profile.scouting
  const say = attributes.map(([name, v]) => `${name}: ${typeof v === 'number' ? `${v} of 5 stars` : v}`)
  const p = new Picture(416, 316, `Scouting report by ${source}. ${profile.name}, ${rating} ${position}. ${say.join('. ')}. Playstyles: ${playstyles.join(', ')}`, theme).frame()
  p.text('Player card', 20, 36, { size: 19 }).text(source, 396, 35, { font: 'mono', size: 12, fill: theme.muted, align: 'right' })

  const x = 20, y = 56, w = 152, h = 240, ink = theme.onYellow
  p.frame(x, y, w, h, { line: theme.yellow, fill: theme.yellow })
  p.text(rating, x + 14, y + 50, { size: 48, track: -0.03, fill: ink }).text(position, x + 76, y + 50, { font: 'mono', size: 22, fill: ink })
  const lawn = y + 72 + PLAYER[0].length * PX
  film(p, 'r', PLAYER.length, 0.8, i => p.pixels(PLAYER[i], x + 20, y + 72, { fill: { j: '#fffdf8', k: '#cfc6b0', c: ink, s: '#a8643a', d: '#7d4526', w: '#fffdf8', b: ink, h: '#2b1a10' } }))
  p.css('@keyframes g{to{transform:translateX(-48px)}}').motion('.g{animation:g .6s steps(12) infinite}')
  p.add(`<svg x="${x + 12}" y="${lawn}" width="${w - 24}" height="8"><g class="g">`).pixels(['########....'.repeat(4), '..####..####'.repeat(4)], 0, 0, { fill: ink }).add('</g></svg>')
  p.text(profile.highlight, x + w / 2, y + h - 22, { size: 21, fill: ink, align: 'middle' })

  attributes.forEach(([name, value], i) => {
    const row = 76 + i * 28
    p.text(name, 192, row, { font: 'mono', size: 13, fill: theme.soft })
    if (typeof value === 'number') for (let s = 0; s < 5; s++) p.pixels(STAR, 306 + s * 18.5, row - 12, { px: 2, fill: s < value ? theme.ink : theme.line })
    else p.text(value, 396, row, { font: 'mono', size: 13, align: 'right' })
  })
  p.text('Playstyles', 192, 206, { size: 15 })
  playstyles.forEach((style, i) => {
    const [a, b] = [192 + i % 2 * 104, 220 + (i >> 1) * 40]
    p.frame(a, b, 100, 34).text(style, a + 50, b + 21.5, { font: 'mono', size: 12.5, align: 'middle' })
  })
  return p
}

/** The marks out of 99 behind the rating. */
export function scouting(theme, profile) {
  const { metrics, distribution, source } = profile.scouting, cells = 24, best = Math.max(...metrics.map(m => m[2]))
  const p = new Picture(416, 316, `Scouting metrics by ${source}: ${metrics.map(([n, v, s]) => `${n} ${v}, mark ${s}`).join('; ')}. Top ${distribution.map(d => d.join(' ')).join(', top ')}`, theme).frame()
  p.text('Scouting metrics', 20, 36, { size: 19 }).text(source, 396, 35, { font: 'mono', size: 12, fill: theme.muted, align: 'right' })
  metrics.forEach(([name, value, mark], i) => {
    const y = 72 + i * 24, full = Math.round(mark / 99 * cells)
    p.text(name, 20, y, { font: 'mono', size: 13 }).text(value, 210, y, { font: 'mono', size: 13, fill: theme.muted, align: 'right' })
    for (const [from, to, fill] of [[0, full, mark === best ? theme.yellow : theme.ink], [full, cells, theme.line]]) {
      if (to > from) p.add(`<path shape-rendering="crispEdges" fill="${fill}" d="${Array.from({ length: to - from }, (_, c) => `M${224 + (from + c) * 6} ${y - 11}h4v12h-4z`).join('')}"/>`)
    }
    p.text(mark, 396, y, { font: 'mono', size: 13, align: 'right' })
  })
  distribution.forEach(([share, of], i) => {
    const x = i ? 216 : 20
    p.text(`Top ${share}`, x, 278, { size: 21, track: -0.01 }).text(of, x, 296, { font: 'mono', size: 12, fill: theme.muted })
  })
  return p
}

const DISC = Array.from({ length: 24 }, (_, y) => Array.from({ length: 24 }, (_, x) => {
  const d = Math.hypot(x - 11.5, y - 11.5)
  return d > 12 ? '.' : d < 1 ? '.' : d < 4 ? 'l' : d > 5 && Math.floor(d) % 2 ? 'g' : 'v'
}).join(''))

/** The favorite song: a record that turns and an equaliser that jumps. */
export function song(theme, { title, artist }) {
  const p = new Picture(416, 136, `Favorite song: ${title} by ${artist}, play it on Spotify`, theme).frame()
  const night = theme.name === 'dark'
  p.pixels(DISC, 20, 20, { fill: { v: night ? '#0b0a09' : theme.ink, g: night ? '#2d2a25' : '#3b372f', l: theme.yellow } })
  // light on the grooves goes round
  film(p, 'v', 8, 1.6, (i) => {
    const a = i / 8 * Math.PI
    p.pixels(DISC.map((row, y) => [...row].map((c, x) => {
      const dx = x - 11.5, dy = y - 11.5, d = Math.hypot(dx, dy), off = Math.abs(Math.sin(Math.atan2(dy, dx) - a))
      return c !== '.' && d > 5 && d < 11.5 && off < 0.2 ? '#' : c === 'l' && d > 2 && d < 3.6 && off < 0.3 ? 'o' : '.'
    }).join('')), 20, 20, { fill: { '#': night ? '#5a544a' : '#8d8576', o: theme.onYellow } })
  })
  p.text(title, 136, 52, { size: 30, track: -0.02 }).text(artist, 136, 74, { font: 'mono', size: 14, fill: theme.soft })
  // the bars all play the same tune, each from another moment
  const bars = 40, high = 7
  p.css('@keyframes b{0%{transform:translateY(8px)}20%{transform:translateY(-4px)}40%{transform:translateY(16px)}60%{transform:translateY(4px)}80%{transform:translateY(20px)}}')
  p.motion('.b{animation:b 1.2s step-end infinite}')
  p.add(`<svg x="136" y="88" width="260" height="${high * PX}">`)
  for (let i = 0; i < bars; i++) {
    const y = [8, 0, 12, 4, 16, 8, 20, 4][i * 5 % 8]
    p.add(`<path class="b" style="animation-delay:-${(i * 0.37 % 1.2).toFixed(2)}s;transform:translateY(${y}px)" shape-rendering="crispEdges" fill="${theme.ink}" d="M${i * 6.5} 0h4v40h-4z"/>`)
  }
  return p.add('</svg>')
}
