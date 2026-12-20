import { compareSeason, lastRegularWeek, playBrackets, score } from './season'
import type { Finish, SeasonData, TeamWeek } from './types'

type Side = { wins: number; losses: number; ties: number; titles: number; toiletBowls: number; playoffs: number }

export type ManagerSummary = {
  userId: string
  manager: string
  seasons: number
  games: number
  real: Side
  noKickers: Side
  /** No-kicker wins minus real wins. Negative: kickers won them games. */
  winsGained: number
  kickerPoints: number
  kickerPerGame: number
  /** Kicker points as a share of all real points. */
  kickerShare: number
}

export type GameSide = { manager: string; real: number; noKickers: number }
export type GameRef = { season: string; week: number; label?: string; winner: GameSide; loser: GameSide }

export type SeasonLine = {
  season: string
  realChampion: string | null
  noKickersChampion: string | null
  realToiletBowl: string | null
  noKickersToiletBowl: string | null
  gamesFlipped: number
  games: number
  kickerShare: number
}

export type AllTime = {
  managers: ManagerSummary[]
  seasons: SeasonLine[]
  tidbits: {
    gamesFlipped: number
    gamesTotal: number
    biggestKickerWeek: { manager: string; season: string; week: number; points: number }
    worstKickerWeek: { manager: string; season: string; week: number; points: number }
    biggestKickerSeason: { manager: string; season: string; points: number }
    /** The flipped game the real winner would have lost by the most without kickers. */
    biggestSwing: GameRef | null
    /** Real playoff and Toilet Bowl games whose result flips without kickers. */
    playoffFlips: GameRef[]
  }
}

const blank = (): Side => ({ wins: 0, losses: 0, ties: 0, titles: 0, toiletBowls: 0, playoffs: 0 })
const r2 = (n: number) => Math.round(n * 100) / 100

/** seasons: newest first. */
export function allTime(seasons: SeasonData[]): AllTime {
  // The newest season a manager played sets the name we show.
  const latestName = new Map<string, string>()
  for (const s of [...seasons].reverse()) for (const t of s.teams) latestName.set(t.userId, t.manager)

  const managers = new Map<string, ManagerSummary & { realPoints: number }>()
  const get = (userId: string) => {
    let m = managers.get(userId)
    if (!m) {
      m = {
        userId,
        manager: latestName.get(userId) || '',
        seasons: 0,
        games: 0,
        real: blank(),
        noKickers: blank(),
        winsGained: 0,
        kickerPoints: 0,
        kickerPerGame: 0,
        kickerShare: 0,
        realPoints: 0,
      }
      managers.set(userId, m)
    }
    return m
  }

  let gamesFlipped = 0
  let gamesTotal = 0
  let biggestKickerWeek = { manager: '', season: '', week: 0, points: -Infinity }
  let worstKickerWeek = { manager: '', season: '', week: 0, points: Infinity }
  let biggestKickerSeason = { manager: '', season: '', points: -Infinity }
  let biggestSwing: GameRef | null = null
  let swingMargin = -Infinity
  const playoffFlips: GameRef[] = []
  const lines: SeasonLine[] = []

  for (const s of seasons) {
    const userOf = new Map(s.teams.map((t) => [t.rosterId, t.userId]))
    const nameOf = (rosterId: number) => latestName.get(userOf.get(rosterId) || '') || ''
    const rows = compareSeason(s)
    const finishName = (k: 'real' | 'noKickers', f: Finish) => {
      const row = rows.find((r) => r[k].finish === f)
      return row ? latestName.get(row.team.userId) || row.team.manager : null
    }

    for (const row of rows) {
      const m = get(row.team.userId)
      m.seasons++
      for (const k of ['real', 'noKickers'] as const) {
        const side = m[k]
        side.wins += row[k].wins
        side.losses += row[k].losses
        side.ties += row[k].ties
        if (row[k].finish === 'Champion') side.titles++
        if (row[k].finish === 'Toilet Bowl') side.toiletBowls++
        if (row[k].finish && row[k].finish !== 'Toilet Bowl') side.playoffs++
      }
      if (row.kickerPoints > biggestKickerSeason.points) {
        biggestKickerSeason = { manager: m.manager, season: s.season, points: r2(row.kickerPoints) }
      }
    }

    let seasonFlipped = 0
    let seasonGames = 0
    let seasonKicker = 0
    let seasonPoints = 0
    const last = lastRegularWeek(s)
    for (let w = 1; w <= last; w++) {
      const week = s.weeks[w - 1] || []
      for (const tw of week) {
        if (tw.matchupId == null) continue
        const m = get(userOf.get(tw.rosterId)!)
        m.games++
        m.kickerPoints += tw.kicker
        m.realPoints += tw.points
        seasonKicker += tw.kicker
        seasonPoints += tw.points
        if (tw.kicker > biggestKickerWeek.points) biggestKickerWeek = { manager: m.manager, season: s.season, week: w, points: tw.kicker }
        if (tw.kicker < worstKickerWeek.points) worstKickerWeek = { manager: m.manager, season: s.season, week: w, points: tw.kicker }
      }
      const seen = new Set<number>()
      for (const tw of week) {
        if (tw.matchupId == null || seen.has(tw.matchupId)) continue
        seen.add(tw.matchupId)
        const opp = week.find((o) => o.matchupId === tw.matchupId && o.rosterId !== tw.rosterId)
        if (!opp) continue
        seasonGames++
        const game = flipped(tw, opp)
        if (game) {
          seasonFlipped++
          const ref = gameRef(s.season, w, game, nameOf)
          const margin = ref.loser.noKickers - ref.winner.noKickers
          if (margin > swingMargin) {
            swingMargin = margin
            biggestSwing = ref
          }
        }
      }
    }
    gamesFlipped += seasonFlipped
    gamesTotal += seasonGames

    const real = playBrackets(s, 'real')
    for (const [kind, games] of [
      ['winners', real.winners],
      ['losers', real.losers],
    ] as const) {
      for (const g of games) {
        if (g.status !== 'final' || g.t1 == null || g.t2 == null) continue
        // Only the games that settle a title or last place, or knock a team out of the race for them.
        if (g.p != null && g.p !== 1) continue
        const week = s.weeks[g.week - 1] || []
        const a = week.find((x) => x.rosterId === g.t1)
        const b = week.find((x) => x.rosterId === g.t2)
        if (!a || !b) continue
        const game = flipped(a, b)
        if (!game) continue
        const label =
          kind === 'winners' ? (g.p === 1 ? 'Final' : 'Playoffs') : g.p === 1 ? 'Toilet Bowl final' : 'Toilet Bowl'
        playoffFlips.push({ ...gameRef(s.season, g.week, game, nameOf), label })
      }
    }

    lines.push({
      season: s.season,
      realChampion: finishName('real', 'Champion'),
      noKickersChampion: finishName('noKickers', 'Champion'),
      realToiletBowl: finishName('real', 'Toilet Bowl'),
      noKickersToiletBowl: finishName('noKickers', 'Toilet Bowl'),
      gamesFlipped: seasonFlipped,
      games: seasonGames,
      kickerShare: seasonPoints ? seasonKicker / seasonPoints : 0,
    })
  }

  const list = Array.from(managers.values()).map(({ realPoints, ...m }) => ({
    ...m,
    kickerPoints: r2(m.kickerPoints),
    winsGained: m.noKickers.wins - m.real.wins,
    kickerPerGame: m.games ? m.kickerPoints / m.games : 0,
    kickerShare: realPoints ? m.kickerPoints / realPoints : 0,
  }))
  for (const m of list) m.kickerPerGame = m.games ? m.kickerPoints / m.games : 0
  list.sort((a, b) => b.winsGained - a.winsGained || a.manager.localeCompare(b.manager))

  return {
    managers: list,
    seasons: lines,
    tidbits: { gamesFlipped, gamesTotal, biggestKickerWeek, worstKickerWeek, biggestKickerSeason, biggestSwing, playoffFlips },
  }
}

/** The real winner and loser of a game the kickers decided, or null if the result stands without them. */
function flipped(a: TeamWeek, b: TeamWeek): { winner: TeamWeek; loser: TeamWeek } | null {
  const ra = score(a, 'real'),
    rb = score(b, 'real')
  const na = score(a, 'noKickers'),
    nb = score(b, 'noKickers')
  if (ra === rb) return null
  const [winner, loser] = ra > rb ? [a, b] : [b, a]
  const nw = winner === a ? na : nb
  const nl = winner === a ? nb : na
  return nw < nl ? { winner, loser } : null
}

function gameRef(season: string, week: number, g: { winner: TeamWeek; loser: TeamWeek }, nameOf: (id: number) => string): GameRef {
  const side = (t: TeamWeek): GameSide => ({ manager: nameOf(t.rosterId), real: score(t, 'real'), noKickers: score(t, 'noKickers') })
  return { season, week, winner: side(g.winner), loser: side(g.loser) }
}
