// What GitHub knows about an account. The token of a workflow only sees what is public, and so do the pictures.

const day = 864e5

export async function numbers(login, token) {
  const headers = { authorization: `Bearer ${token}`, 'user-agent': 'readme-pictures' }
  const ask = async (query) => {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers, body: JSON.stringify({ query, variables: { login } }) })
    const answer = await r.json()
    if (!r.ok || answer.errors) throw new Error(`GitHub: ${r.status} ${JSON.stringify(answer.errors ?? answer).slice(0, 300)}`)
    return answer.data.user
  }
  const calendar = 'contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount contributionLevel}}}'
  const user = await ask(`query($login:String!){user(login:$login){
    pullRequests{totalCount} issues{totalCount}
    repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100,orderBy:{field:PUSHED_AT,direction:DESC}){totalCount nodes{isFork stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
    contributionsCollection{contributionYears ${calendar}}}}`)
  const all = await ask(`query($login:String!){user(login:$login){${user.contributionsCollection.contributionYears.map(y => `y${y}:contributionsCollection(from:"${y}-01-01T00:00:00Z",to:"${y}-12-31T23:59:59Z"){totalCommitContributions ${calendar}}`).join(' ')}}}`)
  const search = await fetch(`https://api.github.com/search/commits?per_page=1&q=${encodeURIComponent(`author:${login}`)}`, { headers })

  const days = c => c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
  const today = days(user.contributionsCollection).at(-1).date
  const history = Object.values(all).flatMap(days).filter(d => d.date <= today).sort((a, b) => a.date < b.date ? -1 : 1).map(d => ({ date: d.date, count: d.contributionCount }))
  const repositories = user.repositories.nodes

  return {
    today,
    first: Math.min(...user.contributionsCollection.contributionYears),
    contributions: history.reduce((s, d) => s + d.count, 0),
    commits: search.ok ? (await search.json()).total_count : Object.values(all).reduce((s, c) => s + c.totalCommitContributions, 0),
    stars: repositories.reduce((s, r) => s + r.stargazerCount, 0),
    pulls: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    repositories: user.repositories.totalCount,
    streak: streaks(history),
    languages: languages(repositories.filter(r => !r.isFork)),
    lastDays: history.slice(-30),
    year: { total: user.contributionsCollection.contributionCalendar.totalContributions, weeks: user.contributionsCollection.contributionCalendar.weeks.map(w => w.contributionDays.map(d => ({ date: d.date, weekday: d.weekday, count: d.contributionCount, level: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(d.contributionLevel) }))) },
  }
}

/** Days in a row with a contribution: the run that is still going (today may still be empty) and the longest one. */
export function streaks(history) {
  let run = 0
  let longest = { days: 0 }
  history.forEach((d, i) => {
    run = !d.count ? 0 : i && Date.parse(d.date) - Date.parse(history[i - 1].date) > day ? 1 : run + 1
    if (run > longest.days) longest = { days: run, to: d.date, from: history[i - run + 1].date }
  })
  let now = 0
  for (let i = history.length - 1 - (history.at(-1)?.count ? 0 : 1); i >= 0 && history[i].count; i--) now++
  return { now, longest }
}

/** The eight most used languages: how much is written in one and in how many repositories count the same. */
export function languages(repositories) {
  const found = new Map()
  for (const r of repositories) {
    for (const { size, node } of r.languages.edges) {
      const l = found.get(node.name) ?? { size: 0, count: 0 }
      found.set(node.name, { size: l.size + size, count: l.count + 1 })
    }
  }
  const top = [...found].map(([name, l]) => ({ name, weight: Math.sqrt(l.size * l.count) })).sort((a, b) => b.weight - a.weight).slice(0, 8)
  const sum = top.reduce((s, l) => s + l.weight, 0)
  return top.map(l => ({ name: l.name, share: l.weight / sum }))
}
