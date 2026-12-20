import type {
  BracketGame,
  Brackets,
  ComparisonRow,
  Finish,
  GameStatus,
  Mode,
  RawBracketGame,
  RawSeason,
  SeasonData,
  TableRow,
  TeamWeek,
} from './types'

const round2 = (n: number) => Math.round(n * 100) / 100

export function toSeasonData(raw: RawSeason): SeasonData {
  const kickerSlot = raw.league.roster_positions.filter((p) => p !== 'BN').indexOf('K')
  const userById = new Map(raw.users.map((u) => [u.user_id, u]))
  return {
    season: raw.league.season,
    leagueId: raw.league.league_id,
    leagueName: raw.league.name,
    playoffWeekStart: raw.league.settings.playoff_week_start || 15,
    playoffTeams: raw.league.settings.playoff_teams || 6,
    lastScoredWeek: raw.league.settings.last_scored_leg || 0,
    teams: raw.rosters.map((r) => {
      const u = r.owner_id ? userById.get(r.owner_id) : undefined
      return {
        rosterId: r.roster_id,
        name: u?.team_name || u?.display_name || `Team ${r.roster_id}`,
        manager: u?.display_name || '',
        userId: r.owner_id || `roster-${r.roster_id}`,
      }
    }),
    weeks: raw.matchups.map((week) =>
      (week || []).map((m) => ({
        rosterId: m.roster_id,
        matchupId: m.matchup_id,
        points: m.custom_points != null ? round2(m.custom_points) : m.points || 0,
        kicker: kickerSlot >= 0 ? m.starters_points?.[kickerSlot] || 0 : 0,
        overridden: m.custom_points != null,
      }))
    ),
    winnersBracket: raw.winners_bracket || [],
    losersBracket: raw.losers_bracket || [],
  }
}

export function score(tw: TeamWeek, mode: Mode): number {
  return round2(mode === 'real' ? tw.points : tw.points - tw.kicker)
}

export function lastRegularWeek(s: SeasonData): number {
  return Math.min(s.lastScoredWeek, s.playoffWeekStart - 1)
}

/** Regular-season table, ranked by win percentage then points for (Sleeper's default). */
export function regularSeasonTable(s: SeasonData, mode: Mode): TableRow[] {
  const rows = new Map<number, TableRow>(
    s.teams.map((t) => [
      t.rosterId,
      { rosterId: t.rosterId, rank: 0, wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, kickerPoints: 0 },
    ])
  )
  const lastWeek = lastRegularWeek(s)
  for (let w = 1; w <= lastWeek; w++) {
    const week = s.weeks[w - 1] || []
    for (const tw of week) {
      if (tw.matchupId == null) continue
      const opp = week.find((o) => o.matchupId === tw.matchupId && o.rosterId !== tw.rosterId)
      const row = rows.get(tw.rosterId)
      if (!opp || !row) continue
      const a = score(tw, mode)
      const b = score(opp, mode)
      row.pointsFor += a
      row.pointsAgainst += b
      row.kickerPoints += tw.kicker
      if (a > b) row.wins++
      else if (a < b) row.losses++
      else row.ties++
    }
  }
  const pct = (r: TableRow) => {
    const g = r.wins + r.losses + r.ties
    return g ? (r.wins + r.ties / 2) / g : 0
  }
  const sorted = Array.from(rows.values()).map((r) => ({ ...r, pointsFor: round2(r.pointsFor), pointsAgainst: round2(r.pointsAgainst), kickerPoints: round2(r.kickerPoints) }))
  sorted.sort((a, b) => pct(b) - pct(a) || b.pointsFor - a.pointsFor)
  sorted.forEach((r, i) => (r.rank = i + 1))
  return sorted
}

function weekStatus(s: SeasonData, week: number): GameStatus {
  if (week <= s.lastScoredWeek) return 'final'
  const started = (s.weeks[week - 1] || []).some((tw) => tw.points > 0)
  return started ? 'live' : 'upcoming'
}

/**
 * Replays one of Sleeper's brackets. Sleeper's bracket gives the shape (who
 * plays whom, which games feed which, placement games); the teams in its
 * seeded slots are swapped for whoever holds that same rank in this mode's
 * table, so the no-kicker bracket is seeded by the no-kicker table.
 */
function playBracket(
  s: SeasonData,
  mode: Mode,
  template: RawBracketGame[],
  realRankOf: Map<number, number>,
  rosterAtRank: Map<number, number>,
  kind: 'winners' | 'losers'
): BracketGame[] {
  const byM = new Map<number, BracketGame>()
  const seat = (rosterId: number | null) => {
    if (rosterId == null) return null
    const rank = realRankOf.get(rosterId)
    return rank == null ? rosterId : rosterAtRank.get(rank) ?? rosterId
  }
  const from = (f: { w?: number; l?: number } | undefined, slot: number | null) => {
    if (!f) return seat(slot)
    const g = f.w != null ? byM.get(f.w) : byM.get(f.l!)
    if (!g) return null
    return f.w != null ? g.advances : g.eliminated
  }
  // Lower is better: rank 1 in the playoffs, last place in the Toilet Bowl.
  const seedValue = (id: number) => (kind === 'winners' ? 1 : -1) * rosterRank(rosterAtRank, id)
  const ordered = [...template].sort((a, b) => a.r - b.r || a.m - b.m)
  const seats = new Map<number, [number | null, number | null]>()
  for (const round of Array.from(new Set(ordered.map((g) => g.r)))) {
    const games = ordered.filter((g) => g.r === round)
    for (const g of games) seats.set(g.m, [from(g.t1_from, g.t1), from(g.t2_from, g.t2)])
    // Sleeper reseeds after round 1: the best-seeded team on a bye meets the
    // worst-seeded team still alive, whatever its bracket line says.
    const byeGames = games.filter((g) => !g.p && (!!g.t1_from?.w !== !!g.t2_from?.w))
    if (byeGames.length > 1 && byeGames.every((g) => seats.get(g.m)!.every((x) => x != null))) {
      const byeSide = (g: RawBracketGame) => (g.t1_from?.w ? 1 : 0)
      const byes = byeGames.map((g) => ({ g, id: seats.get(g.m)![byeSide(g)]! }))
      const challengers = byeGames.map((g) => seats.get(g.m)![1 - byeSide(g)]!)
      byes.sort((a, b) => seedValue(a.id) - seedValue(b.id))
      challengers.sort((a, b) => seedValue(b) - seedValue(a))
      byes.forEach(({ g, id }, i) => {
        const pair: [number, number] = byeSide(g) === 0 ? [id, challengers[i]] : [challengers[i], id]
        seats.set(g.m, pair)
      })
    }
    for (const g of games) playGame(g)
  }
  return template.map((g) => byM.get(g.m)!)

  function playGame(g: RawBracketGame) {
    const week = s.playoffWeekStart + g.r - 1
    const [t1, t2] = seats.get(g.m)!
    const status = weekStatus(s, week)
    const scoreOf = (id: number | null) => {
      if (id == null || status === 'upcoming') return null
      const tw = (s.weeks[week - 1] || []).find((x) => x.rosterId === id)
      return tw ? score(tw, mode) : null
    }
    const s1 = scoreOf(t1)
    const s2 = scoreOf(t2)
    let advances: number | null = null
    let eliminated: number | null = null
    if (status === 'final' && t1 != null && t2 != null && s1 != null && s2 != null) {
      const rank1 = rosterRank(rosterAtRank, t1)
      const rank2 = rosterRank(rosterAtRank, t2)
      // Ties go to the better seed in the playoffs and the worse seed in the Toilet Bowl.
      const t1Higher = s1 > s2 || (s1 === s2 && rank1 < rank2)
      const t1Moves = kind === 'winners' ? t1Higher : !t1Higher
      advances = t1Moves ? t1 : t2
      eliminated = t1Moves ? t2 : t1
    }
    byM.set(g.m, { m: g.m, r: g.r, p: g.p ?? null, week, t1, t2, s1, s2, status, advances, eliminated })
  }
}

function rosterRank(rosterAtRank: Map<number, number>, rosterId: number): number {
  for (const [rank, id] of Array.from(rosterAtRank.entries())) if (id === rosterId) return rank
  return 99
}

export function playBrackets(s: SeasonData, mode: Mode): Brackets {
  const realTable = regularSeasonTable(s, 'real')
  const table = mode === 'real' ? realTable : regularSeasonTable(s, mode)
  const realRankOf = new Map(realTable.map((r) => [r.rosterId, r.rank]))
  const rosterAtRank = new Map(table.map((r) => [r.rank, r.rosterId]))
  return {
    winners: playBracket(s, mode, s.winnersBracket, realRankOf, rosterAtRank, 'winners'),
    losers: playBracket(s, mode, s.losersBracket, realRankOf, rosterAtRank, 'losers'),
  }
}

export function finishes(b: Brackets): Map<number, Finish> {
  const out = new Map<number, Finish>()
  for (const g of b.winners) {
    for (const id of [g.t1, g.t2]) if (id != null && !out.has(id)) out.set(id, 'Playoffs')
  }
  const final = b.winners.find((g) => g.p === 1)
  if (final?.advances != null) {
    out.set(final.advances, 'Champion')
    if (final.eliminated != null) out.set(final.eliminated, 'Runner-up')
  }
  const third = b.winners.find((g) => g.p === 3)
  if (third?.advances != null) out.set(third.advances, 'Third')
  const toilet = b.losers.find((g) => g.p === 1)
  if (toilet?.advances != null) out.set(toilet.advances, 'Toilet Bowl')
  return out
}

/** One row per team: real and no-kicker rank, record and finish. Sorted by no-kicker rank. */
export function compareSeason(s: SeasonData): ComparisonRow[] {
  const real = regularSeasonTable(s, 'real')
  const noK = regularSeasonTable(s, 'noKickers')
  const realFinish = finishes(playBrackets(s, 'real'))
  const noKFinish = finishes(playBrackets(s, 'noKickers'))
  return noK.map((n) => {
    const r = real.find((x) => x.rosterId === n.rosterId)!
    const side = (row: TableRow, f: Map<number, Finish>) => ({
      rank: row.rank,
      wins: row.wins,
      losses: row.losses,
      ties: row.ties,
      pointsFor: row.pointsFor,
      finish: f.get(row.rosterId) ?? null,
    })
    return {
      team: s.teams.find((t) => t.rosterId === n.rosterId)!,
      kickerPoints: r.kickerPoints,
      real: side(r, realFinish),
      noKickers: side(n, noKFinish),
    }
  })
}
