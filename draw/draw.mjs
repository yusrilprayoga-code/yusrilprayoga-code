// node draw/draw.mjs <folder> [numbers.json]
// Draws every picture of the README into that folder, once for GitHub's dark theme and once for the light one.
// The numbers come from GitHub (GITHUB_TOKEN), or from a file that an earlier run has left behind.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { THEMES } from './kit.mjs'
import { numbers } from './numbers.mjs'
import { banner, button, desk, ground, player, scouting, song, stack } from './pictures.mjs'
import { calendar, languages, range, totals } from './stats.mjs'

const [out = 'out', saved] = process.argv.slice(2)
const profile = JSON.parse(readFileSync(new URL('../profile.json', import.meta.url), 'utf8'))

const data = saved ? JSON.parse(readFileSync(saved, 'utf8')) : await numbers(profile.login, process.env.GITHUB_TOKEN)

mkdirSync(out, { recursive: true })
writeFileSync(`${out}/numbers.json`, `${JSON.stringify(data)}\n`)
for (const theme of Object.values(THEMES)) {
  const save = (name, picture) => writeFileSync(`${out}/${name}-${theme.name}.svg`, String(picture))
  save('banner', banner(theme, profile))
  save('desk', desk(theme))
  save('ground', ground(theme))
  for (const link of profile.links) save(link.file, button(theme, link))
  for (const chest of profile.stack) save(chest.file, stack(theme, chest))
  save('player', player(theme, profile))
  save('scouting', scouting(theme, profile))
  save('song', song(theme, profile.song))
  save('numbers', totals(theme, data))
  save('languages', languages(theme, data))
  save('last-days', range(theme, data))
  save('calendar', calendar(theme, data))
}
