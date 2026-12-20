import { lastRegularWeek } from './season'
import type { SeasonData } from './types'

/** One NFL kicker's week, scored with the league's kicker settings. */
export type PoolKicker = { id: string; name: string; team: string | null; points: number }

/** Every NFL kicker who played, week by week. Index 0 is week 1. */
export type KickerPool = { season: string; weeks: PoolKicker[][] }

export type PickerRow = {
  userId: string
  manager: string
  starts: number
  /** Average weekly rank of the kicker they started among every kicker who played. Lower is better. */
  avgRank: number
  /** Average share of the other kickers that week theirs outscored. */
  beatShare: number
  top5: number
  firsts: number
  bottom5: number
}

export type KickerOfYear = { name: string; team: string | null; points: number; games: number }

export type PickerSeason = { season: string; rows: PickerRow[]; kicker: KickerOfYear | null }

export type KickerPickers = { allTime: PickerRow[]; seasons: PickerSeason[] }

const r2 = (n: number) => Math.round(n * 100) / 100

/** A kicker's points for a week under the league's scoring settings. */
export function kickerPoints(stats: Record<string, number>, scoring: Record<string, number>): number {
  let total = 0
  for (const key of Object.keys(scoring)) total += (scoring[key] || 0) * (stats[key] || 0)
  return r2(total)
}

/** 1 + the number of kickers who outscored this one. */
export function rankAmong(points: number, pool: PoolKicker[]): number {
  return 1 + pool.filter((k) => k.points > points + 1e-9).length
}

type Start = { userId: string; rank: number; n: number }

function summarise(userId: string, manager: string, starts: Start[]): PickerRow {
  const sum = (f: (x: Start) => number) => starts.reduce((a, x) => a + f(x), 0)
  return {
    userId,
    manager,
    starts: starts.length,
    avgRank: r2(sum((x) => x.rank) / starts.length),
    beatShare: sum((x) => (x.n > 1 ? (x.n - x.rank) / (x.n - 1) : 0)) / starts.length,
    top5: starts.filter((x) => x.rank <= 5).length,
    firsts: starts.filter((x) => x.rank === 1).length,
    bottom5: starts.filter((x) => x.rank > x.n - 5).length,
  }
}

function table(starts: Start[], nameOf: (userId: string) => string): PickerRow[] {
  const byUser = new Map<string, Start[]>()
  for (const x of starts) byUser.set(x.userId, [...(byUser.get(x.userId) || []), x])
  return Array.from(byUser.entries())
    .map(([id, xs]) => summarise(id, nameOf(id), xs))
    .sort((a, b) => a.avgRank - b.avgRank || b.beatShare - a.beatShare)
}

/**
 * Ranks every regular-season kicker start against every NFL kicker who played
 * that week. seasons: newest first; pools: any order, matched by season.
 */
export function kickerPickers(seasons: SeasonData[], pools: KickerPool[]): KickerPickers {
  const latestName = new Map<string, string>()
  for (const s of [...seasons].reverse()) for (const t of s.teams) latestName.set(t.userId, t.manager)
  const nameOf = (id: string) => latestName.get(id) || ''

  const all: Start[] = []
  const out: PickerSeason[] = []
  for (const s of seasons) {
    const pool = pools.find((p) => p.season === s.season)
    if (!pool) continue
    const userOf = new Map(s.teams.map((t) => [t.rosterId, t.userId]))
    const starts: Start[] = []
    for (let w = 1; w <= lastRegularWeek(s); w++) {
      const kickers = pool.weeks[w - 1] || []
      if (kickers.length === 0) continue
      for (const tw of s.weeks[w - 1] || []) {
        if (tw.matchupId == null) continue
        starts.push({ userId: userOf.get(tw.rosterId) || `roster-${tw.rosterId}`, rank: rankAmong(tw.kicker, kickers), n: kickers.length })
      }
    }
    if (starts.length === 0) continue
    all.push(...starts)

    const totals = new Map<string, KickerOfYear>()
    for (const week of pool.weeks.slice(0, lastRegularWeek(s))) {
      for (const k of week) {
        const t = totals.get(k.id) || { name: k.name, team: k.team, points: 0, games: 0 }
        t.points = r2(t.points + k.points)
        t.games++
        t.team = k.team
        totals.set(k.id, t)
      }
    }
    const kicker = Array.from(totals.values()).sort((a, b) => b.points - a.points)[0] || null
    out.push({ season: s.season, rows: table(starts, nameOf), kicker })
  }
  return { allTime: table(all, nameOf), seasons: out }
}
