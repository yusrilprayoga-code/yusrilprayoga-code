// The pictures that change every night: the numbers, the languages, the last thirty days and the calendar.
import { PX, Picture, bayer, measure } from './kit.mjs'

const thousands = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const date = iso => `${+iso.slice(8)} ${MONTHS[+iso.slice(5, 7) - 1]}`
const plural = (n, one, many = `${one}s`) => `${thousands(n)} ${n === 1 ? one : many}`

const FLAME = ['...#...', '...##..', '.#.###.', '.#####.', '###.###', '##...##', '.##.##.']

export function totals(theme, data) {
  const { now, longest } = data.streak
  const items = [
    [thousands(data.contributions), `contributions since ${data.first}`],
    [thousands(data.commits), 'commits'],
    [thousands(data.stars), 'stars earned'],
    [thousands(data.repositories), 'public repositories'],
    [thousands(data.pulls), 'pull requests'],
    [thousands(data.issues), 'issues'],
    [plural(now, 'day'), 'current streak'],
    [plural(longest.days, 'day'), longest.days ? `longest streak, ${longest.to.slice(0, 4)}` : 'longest streak'],
  ]
  const p = new Picture(416, 316, `GitHub in numbers: ${items.map(i => i.join(' ')).join(', ')}`, theme).frame()
  p.text('In numbers', 20, 36, { size: 19 })
  items.forEach(([value, label], i) => {
    const x = i % 2 ? 216 : 20, y = 84 + Math.floor(i / 2) * 64
    p.text(value, x, y, { size: 31, track: -0.02 }).text(label, x, y + 20, { font: 'mono', size: 12, fill: theme.muted })
    if (i === 6 && now) p.pixels(FLAME, x + measure(value, { size: 31, track: -0.02 }) + 10, y - 24, { fill: theme.yellow })
  })
  return p
}

export function languages(theme, data) {
  const p = new Picture(416, 316, `Most used languages: ${data.languages.map(l => `${l.name} ${Math.round(l.share * 100)}%`).join(', ')}`, theme).frame()
  p.text('Most used languages', 20, 36, { size: 19 })
  const most = data.languages[0]?.share ?? 1, cells = 52
  data.languages.forEach(({ name, share }, i) => {
    const y = 60 + i * 30, filled = Math.max(1, Math.round(share / most * cells))
    p.text(name, 20, y + 14, { font: 'mono', size: Math.min(13, 106 / 0.6 / name.length) })
    p.pixels(Array.from({ length: 3 }, (_, r) => Array.from({ length: cells }, (_, c) => c < filled ? '#' : (r + c) % 2 ? '.' : '-').join('')), 132, y + 4, { fill: { '#': i ? theme.ink : theme.yellow, '-': theme.line } })
    p.text(`${(share * 100).toFixed(1)}%`, 396, y + 14, { font: 'mono', size: 13, fill: theme.soft, align: 'right' })
  })
  return p
}

/** The last thirty days as a mountain range: every peak is a day, as high as its contributions. */
export function range(theme, data) {
  const days = data.lastDays, w = 210, h = 60, wide = w / days.length, ground = 9, most = Math.max(...days.map(d => d.count), 1)
  const best = days.findIndex(d => d.count === most), sum = days.reduce((s, d) => s + d.count, 0)
  const p = new Picture(w * PX, h * PX + 28, `The last ${days.length} days: ${plural(sum, 'contribution')}${sum ? `, most on ${date(days[best].date)} (${thousands(most)})` : ''}`, theme)
  const height = i => ground + (days[Math.min(Math.max(i, 0), days.length - 1)].count / most) * (h - ground - 12)
  const top = Array.from({ length: w }, (_, x) => {
    const at = (x + 0.5) / wide - 0.5, i = Math.floor(at), f = at - i
    return Math.round(height(i) + (height(i + 1) - height(i)) * f)
  })
  const rough = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v) }
  // snow on the peaks, light from the left, mist on the ground: the same print as the valley in the banner
  const rows = Array.from({ length: h }, (_, y) => top.map((t, x) => {
    const deep = y - (h - t), up = h - y
    if (deep < 0) return '.'
    if (Math.min(1, up / 16) ** 0.7 <= bayer(x + 4, y + 2)) return '.'
    if (!deep) return 'o'
    const slope = Math.max(-1, Math.min(1, ((top[x + 3] ?? t) - (top[x - 3] ?? t)) / 6))
    const snow = deep < (t - ground) * 0.22 + 2 * rough(x >> 1, 7) ? 0.55 : 0
    return 0.34 + slope * 0.26 + snow + (rough(x >> 1, y >> 1) - 0.5) * 0.16 > bayer(x, y) ? 'a' : 'b'
  }).join(''))
  p.pixels(rows, 0, 0, { fill: theme.name === 'dark' ? { o: theme.ink, a: theme.soft, b: theme.line } : { o: theme.soft, a: '#e4decf', b: theme.soft } })
  // a flag on the highest peak
  if (sum) {
    const x = Math.round((best + 0.5) * wide), y = h - Math.round(height(best)), label = `${plural(most, 'contribution')} on ${date(days[best].date)}`
    const size = 22, left = x * PX + 36 + measure(label, { font: 'mono', size }) > w * PX
    const flag = ['####.', '#####', '####.', '#....', '#....', '#....', '#....'].map(r => left ? [...r].reverse().join('') : r)
    p.pixels(flag, (left ? x - 4 : x) * PX, (y - 7) * PX, { fill: theme.yellow })
    p.text(label, x * PX + (left ? -28 : 32), (y - 7) * PX + 14, { font: 'mono', size, align: left ? 'right' : 'left' })
  }
  const small = { font: 'mono', size: 17, fill: theme.muted }
  return p.text(date(days[0].date), 4, h * PX + 22, small).text(date(days.at(-1).date), w * PX - 4, h * PX + 22, { ...small, align: 'right' })
}

const DOT = ['...', '.#.', '...']
const DAY = ['###', '###', '###']

/** The last 52 weeks. A snake eats every day with a contribution; what it has eaten grows back behind it. */
export function calendar(theme, data) {
  const weeks = data.year.weeks.slice(-52), step = 4 * PX, top = 32, beat = 0.11, body = [16, 12, 12, 12, 8, 8]
  const label = `${plural(data.year.total, 'contribution')} in the last year`
  const p = new Picture(210 * PX, top + 7 * step + 52, label, theme)
  const px = c => 4 + c * step, py = r => top + r * step
  const food = new Map(weeks.flatMap((w, c) => w.filter(d => d.level).map(d => [`${c},${d.weekday}`, d])))
  const way = path(new Set(food.keys()), weeks.length, body.length)
  const seconds = way.length * beat, when = new Map(way.map(([c, r], i) => [`${c},${r}`, i]).reverse())
  const tone = theme.name === 'dark' ? [theme.line, '#5a544a', '#8d8576', '#c4bcaa', theme.ink] : [theme.line, '#cfc8b8', '#9c9484', '#5f584c', theme.ink]

  weeks.forEach((week, c) => week.forEach((d) => {
    p.pixels(DOT, px(c), py(d.weekday), { fill: theme.line })
    if (!d.level) return
    p.add(`<g class="e" style="animation-delay:${(when.get(`${c},${d.weekday}`) * beat - seconds).toFixed(2)}s">`).pixels(DAY, px(c), py(d.weekday), { fill: tone[d.level] }).add('</g>')
  }))
  // the months, where one begins
  weeks.forEach((week, c) => {
    const first = week.find(d => d.date.endsWith('-01'))
    if (first && c < weeks.length - 2) p.text(MONTHS[+first.date.slice(5, 7) - 1], px(c), 18, { font: 'mono', size: 17, fill: theme.muted })
  })
  const foot = py(7) + 32
  p.text(label, 4, foot, { font: 'mono', size: 20 })
  p.text('less', 640, foot, { font: 'mono', size: 17, fill: theme.muted })
  tone.forEach((fill, i) => p.pixels(i ? DAY : DOT, 692 + i * 20, foot - 12, { fill }))
  p.text('more', 796, foot, { font: 'mono', size: 17, fill: theme.muted })

  // the snake: every part follows the same way, one beat after the one before it
  const turns = way.map((_, i) => i).filter(i => !i || i === way.length - 1 || way[i][0] - way[i - 1][0] !== way[i + 1][0] - way[i][0] || way[i][1] - way[i - 1][1] !== way[i + 1][1] - way[i][1])
  const at = ([c, r]) => `transform:translate(${px(c) + 6}px,${py(r) + 6}px)`
  const keys = turns.map((t, k) => `${(t / way.length * 100).toFixed(3)}%{${at(way[t])};animation-timing-function:${turns[k + 1] ? `steps(${turns[k + 1] - t})` : 'step-end'}}`).join('')
  p.css(`.s{${at(way[Math.min(40, way.length - 1)])}}@keyframes s{${keys}100%{${at(way.at(-1))}}}@keyframes e{0%{opacity:0}38%{opacity:1}}`)
  p.motion(`.s{animation:s ${seconds.toFixed(2)}s infinite}.e{animation:e ${seconds.toFixed(2)}s step-end infinite}`)
  body.map((side, i) => [side, i]).reverse().forEach(([side, i]) => {
    p.add(`<g class="s" style="animation-delay:${(i * beat - seconds).toFixed(2)}s"><path fill="${theme.yellow}" shape-rendering="crispEdges" d="M${-side / 2} ${-side / 2}h${side}v${side}h-${side}z"/>${i ? '' : `<path fill="${theme.onYellow}" shape-rendering="crispEdges" d="M-4 -4h4v4h-4zM4 -4h4v4h-4z"/>`}</g>`)
  })
  return p
}

/** The way of the snake: in from the left, always to the nearest food around its own body, out at the nearest side. */
export function path(food, columns, length) {
  const left = new Set(food), way = []
  for (let c = -length - 1; c < 0; c++) way.push([c, 3])
  const near = (goal, body) => {
    const start = way.at(-1), from = new Map([[String(start), null]]), queue = [start]
    for (const here of queue) {
      if (goal(here)) { const back = []; for (let k = here; k && k !== start; k = from.get(String(k))) back.unshift(k); return back }
      for (const [dc, dr] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
        const next = [here[0] + dc, here[1] + dr], id = String(next)
        if (next[0] < -1 || next[0] > columns || next[1] < -1 || next[1] > 7 || from.has(id) || body.has(id)) continue
        from.set(id, here)
        queue.push(next)
      }
    }
  }
  const go = goal => near(goal, new Set(way.slice(-length).map(String))) ?? near(goal, new Set())
  while (left.size) for (const cell of go(c => left.has(String(c)))) { way.push(cell); left.delete(String(cell)) }
  way.push(...go(([c]) => c === -1 || c === columns))
  const out = way.at(-1)[0] < 0 ? -1 : 1
  for (let i = 0; i <= length; i++) way.push([way.at(-1)[0] + out, way.at(-1)[1]])
  return way
}
