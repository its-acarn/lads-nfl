import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { toSeasonData, regularSeasonTable, playBrackets, finishes, compareSeason } from './season'
import type { RawSeason } from './types'

const raw = (season: string): RawSeason =>
  JSON.parse(readFileSync(join(__dirname, '..', '..', 'fixtures', 'league-history', `${season}.json`), 'utf8'))

const COMPLETE = ['2020', '2021', '2022', '2023', '2024', '2025']

describe('toSeasonData', () => {
  it('finds the kicker by roster slot and keeps every scored week', () => {
    const s = toSeasonData(raw('2026'))
    expect(s.season).toBe('2026')
    expect(s.playoffWeekStart).toBe(15)
    expect(s.playoffTeams).toBe(6)
    // 2026 week 14, roster from the fixture: starters_points[8] is the K slot
    const week14 = s.weeks[13]
    const any = week14.find((m) => m.rosterId === raw('2026').matchups[13][0].roster_id)!
    expect(any.kicker).toBe(raw('2026').matchups[13][0].starters_points[8])
    expect(s.teams).toHaveLength(12)
  })
})

describe('regular season, real scoring, matches Sleeper', () => {
  for (const season of COMPLETE) {
    it(`${season}: every team's W-L-T equals Sleeper's roster record`, () => {
      const r = raw(season)
      const table = regularSeasonTable(toSeasonData(r), 'real')
      for (const roster of r.rosters) {
        const row = table.find((t) => t.rosterId === roster.roster_id)!
        expect([row.wins, row.losses, row.ties]).toEqual([roster.settings.wins, roster.settings.losses, roster.settings.ties])
      }
    })
  }
})

describe('brackets, real scoring, reproduce what Sleeper recorded', () => {
  for (const season of COMPLETE) {
    it(`${season}: every playoff and Toilet Bowl game has Sleeper's teams and result`, () => {
      const r = raw(season)
      const { winners, losers } = playBrackets(toSeasonData(r), 'real')
      for (const [mine, theirs] of [
        [winners, r.winners_bracket],
        [losers, r.losers_bracket],
      ] as const) {
        expect(mine).toHaveLength(theirs.length)
        for (const g of theirs) {
          const m = mine.find((x) => x.m === g.m)!
          if (g.t1 != null && g.t2 != null) expect(new Set([m.t1, m.t2])).toEqual(new Set([g.t1, g.t2]))
          // 2020's lower placement games were never settled on Sleeper
          if (g.w != null) expect(m.advances).toBe(g.w)
        }
      }
    })
  }
})

describe('no-kicker scoring', () => {
  it('removes exactly the kicker points from each team', () => {
    const s = toSeasonData(raw('2025'))
    const real = regularSeasonTable(s, 'real')
    const noK = regularSeasonTable(s, 'noKickers')
    for (const row of real) {
      const n = noK.find((x) => x.rosterId === row.rosterId)!
      expect(row.pointsFor - n.pointsFor).toBeCloseTo(row.kickerPoints, 6)
    }
  })

  it('ranks by win percentage, then points for', () => {
    const table = regularSeasonTable(toSeasonData(raw('2025')), 'noKickers')
    for (let i = 1; i < table.length; i++) {
      const a = table[i - 1],
        b = table[i]
      const pct = (r: typeof a) => (r.wins + r.ties / 2) / (r.wins + r.losses + r.ties)
      expect(pct(a) > pct(b) || (pct(a) === pct(b) && a.pointsFor >= b.pointsFor)).toBe(true)
      expect(b.rank).toBe(i + 1)
    }
  })

  it('seeds the no-kicker brackets from the no-kicker table', () => {
    const s = toSeasonData(raw('2024'))
    const table = regularSeasonTable(s, 'noKickers')
    const { winners } = playBrackets(s, 'noKickers')
    const round1Teams = winners.filter((g) => g.r === 1 || (g.r === 2 && !g.p)).flatMap((g) => [g.t1, g.t2])
    const top6 = table.slice(0, 6).map((r) => r.rosterId)
    for (const id of top6) expect(round1Teams).toContain(id)
  })
})

describe('finishes', () => {
  it('2024 real: the champion and the Toilet Bowl loser match Sleeper', () => {
    const r = raw('2024')
    const f = finishes(playBrackets(toSeasonData(r), 'real'))
    const final = r.winners_bracket.find((g) => g.p === 1)!
    const toilet = r.losers_bracket.find((g) => g.p === 1)!
    expect(f.get(final.w!)).toBe('Champion')
    expect(f.get(final.l!)).toBe('Runner-up')
    expect(f.get(toilet.w!)).toBe('Toilet Bowl')
  })
})

describe('in-progress season (2026 snapshot, week 14 last scored)', () => {
  it('stops the table at week 14 and leaves unplayed games pending', () => {
    const s = toSeasonData(raw('2026'))
    const table = regularSeasonTable(s, 'noKickers')
    for (const row of table) expect(row.wins + row.losses + row.ties).toBe(14)
    const { winners } = playBrackets(s, 'noKickers')
    const final = winners.find((g) => g.p === 1)!
    expect(final.status).toBe('upcoming')
    expect(final.advances).toBeNull()
  })
})

describe('compareSeason', () => {
  it('gives each team its real and no-kicker rank and finish', () => {
    const rows = compareSeason(toSeasonData(raw('2023')))
    expect(rows).toHaveLength(12)
    const ranks = rows.map((r) => r.noKickers.rank).sort((a, b) => a - b)
    expect(ranks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(rows.filter((r) => r.real.finish === 'Champion')).toHaveLength(1)
    expect(rows.filter((r) => r.noKickers.finish === 'Champion')).toHaveLength(1)
  })
})
