import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { toSeasonData, compareSeason, regularSeasonTable } from './season'
import { allTime } from './history'
import type { RawSeason, SeasonData } from './types'

const SEASONS = ['2026', '2025', '2024', '2023', '2022', '2021', '2020']
const load = (y: string): SeasonData =>
  toSeasonData(JSON.parse(readFileSync(join(__dirname, '..', '..', 'fixtures', 'league-history', `${y}.json`), 'utf8')) as RawSeason)
const all = SEASONS.map(load)
const summary = allTime(all)

describe('allTime managers', () => {
  it('follows each manager by Sleeper user, across every season they played', () => {
    const userIds = new Set(all.flatMap((s) => s.teams.map((t) => t.userId)))
    expect(summary.managers).toHaveLength(userIds.size)
    const seasonsPlayed = summary.managers.reduce((n, m) => n + m.seasons, 0)
    expect(seasonsPlayed).toBe(all.reduce((n, s) => n + s.teams.length, 0))
  })

  it('sums each manager’s real and no-kicker regular-season wins from the season tables', () => {
    for (const m of summary.managers) {
      let real = 0,
        nk = 0
      for (const s of all) {
        const team = s.teams.find((t) => t.userId === m.userId)
        if (!team) continue
        real += regularSeasonTable(s, 'real').find((r) => r.rosterId === team.rosterId)!.wins
        nk += regularSeasonTable(s, 'noKickers').find((r) => r.rosterId === team.rosterId)!.wins
      }
      expect(m.real.wins).toBe(real)
      expect(m.noKickers.wins).toBe(nk)
      expect(m.winsGained).toBe(nk - real)
    }
  })

  it('sorts managers from most helped by no kickers to most helped by kickers', () => {
    for (let i = 1; i < summary.managers.length; i++) {
      expect(summary.managers[i - 1].winsGained).toBeGreaterThanOrEqual(summary.managers[i].winsGained)
    }
  })

  it('counts titles and Toilet Bowls both ways, one per finished season', () => {
    const finished = all.filter((s) => compareSeason(s).some((r) => r.real.finish === 'Champion')).length
    const sum = (f: (m: (typeof summary.managers)[number]) => number) => summary.managers.reduce((n, m) => n + f(m), 0)
    expect(sum((m) => m.real.titles)).toBe(finished)
    expect(sum((m) => m.noKickers.titles)).toBe(finished)
    expect(sum((m) => m.real.toiletBowls)).toBe(finished)
    expect(sum((m) => m.noKickers.toiletBowls)).toBe(finished)
  })

  it('gives kicker points per game and as a share of all points', () => {
    for (const m of summary.managers) {
      expect(m.kickerPerGame).toBeCloseTo(m.kickerPoints / m.games, 6)
      expect(m.kickerShare).toBeGreaterThan(0)
      expect(m.kickerShare).toBeLessThan(0.2)
    }
  })
})

describe('allTime tidbits', () => {
  it('counts regular-season games whose result flips without kickers, once per game', () => {
    const t = summary.tidbits
    // 12 teams play 6 games a week
    const weeks = all.reduce((n, s) => n + Math.min(s.lastScoredWeek, s.playoffWeekStart - 1), 0)
    expect(t.gamesTotal).toBe(weeks * 6)
    expect(t.gamesFlipped).toBeGreaterThan(0)
    expect(t.gamesFlipped).toBeLessThan(t.gamesTotal)
  })

  it('finds the biggest single kicker week', () => {
    const best = Math.max(...all.flatMap((s) => s.weeks.slice(0, Math.min(s.lastScoredWeek, s.playoffWeekStart - 1)).flat().map((w) => w.kicker)))
    expect(summary.tidbits.biggestKickerWeek.points).toBe(best)
  })

  it('the biggest swing is a flipped game: the real winner loses without kickers', () => {
    const g = summary.tidbits.biggestSwing!
    expect(g.winner.real).toBeGreaterThan(g.loser.real)
    expect(g.winner.noKickers).toBeLessThan(g.loser.noKickers)
  })

  it('lists real playoff games that kickers decided', () => {
    for (const g of summary.tidbits.playoffFlips) {
      expect(g.winner.real).toBeGreaterThan(g.loser.real)
      expect(g.winner.noKickers).toBeLessThan(g.loser.noKickers)
    }
  })

  it('has a line per season, newest first', () => {
    expect(summary.seasons.map((s) => s.season)).toEqual(SEASONS)
  })
})
