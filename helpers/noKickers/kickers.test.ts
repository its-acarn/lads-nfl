import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { toSeasonData } from './season'
import { kickerPickers, kickerPoints, rankAmong, KickerPool, PoolKicker } from './kickers'
import type { RawSeason } from './types'

const dir = join(__dirname, '..', '..', 'fixtures', 'league-history')
const season = (y: string) => toSeasonData(JSON.parse(readFileSync(join(dir, `${y}.json`), 'utf8')) as RawSeason)
const pool = (y: string) => JSON.parse(readFileSync(join(dir, `kickers-${y}.json`), 'utf8')) as KickerPool
const SCORING = { fgm_0_19: 3, fgm_20_29: 3, fgm_30_39: 3, fgm_40_49: 4, fgm_50p: 5, xpm: 1, xpmiss: -1, fgmiss: -1 }

describe('kickerPoints', () => {
  it('applies the league settings to a stat line', () => {
    expect(kickerPoints({ fgm_40_49: 1, fgmiss: 1, xpm: 2, xpmiss: 1, fga: 2, gp: 1 }, SCORING)).toBe(4)
    expect(kickerPoints({ fgm_50p: 2, fgm_20_29: 1, xpm: 3 }, SCORING)).toBe(16)
  })
})

describe('rankAmong', () => {
  const k = (points: number): PoolKicker => ({ id: String(points), name: '', team: null, points })
  it('counts only kickers who scored more, so ties share a rank', () => {
    const p = [k(15), k(12), k(12), k(8), k(3)]
    expect(rankAmong(15, p)).toBe(1)
    expect(rankAmong(12, p)).toBe(2)
    expect(rankAmong(8, p)).toBe(4)
    expect(rankAmong(0, p)).toBe(6)
  })
})

describe('kickerPickers', () => {
  const seasons = [season('2026'), season('2020')]
  const result = kickerPickers(seasons, [pool('2020'), pool('2026')])
  const s2026 = result.seasons.find((x) => x.season === '2026')!
  const s2020 = result.seasons.find((x) => x.season === '2020')!

  it('ranks every regular-season start, one per team per week', () => {
    expect(s2026.rows).toHaveLength(12)
    s2026.rows.forEach((r) => expect(r.starts).toBe(14))
    expect(result.allTime.reduce((n, r) => n + r.starts, 0)).toBe(14 * 12 * 2)
  })

  it('matches the hand-checked 2026 numbers', () => {
    // andymci and yaks tie on average rank (165 / 14); andymci beat more of the field.
    expect(s2026.rows.slice(0, 2).map((r) => r.manager)).toEqual(['andymci', 'yaks'])
    expect(s2026.rows[0].avgRank).toBe(s2026.rows[1].avgRank)
    const me = s2026.rows.find((r) => r.manager === 'StranraerCarny')!
    expect(me.avgRank).toBeCloseTo(14.93, 2)
    expect(s2026.rows.indexOf(me)).toBe(10)
    expect(s2026.rows.find((r) => r.manager === 'YerMan')!.firsts).toBe(4)
  })

  it('names the top-scoring kicker of each season', () => {
    expect(s2026.kicker?.name).toBe("Ka'imi Fairbairn")
    expect(s2026.kicker?.points).toBe(140)
    expect(s2020.kicker?.name).toBe('Jason Sanders')
  })

  it('follows a manager through a name change by Sleeper user', () => {
    // phillyson in 2020 is YerMan from 2021.
    const yerMan = result.allTime.find((r) => r.manager === 'YerMan')!
    expect(yerMan.starts).toBe(28)
    expect(result.allTime.some((r) => r.manager === 'phillyson')).toBe(false)
  })

  it('sorts best average rank first', () => {
    const ranks = result.allTime.map((r) => r.avgRank)
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
  })

  it('skips a season with no kicker data', () => {
    expect(kickerPickers(seasons, [pool('2026')]).seasons.map((x) => x.season)).toEqual(['2026'])
  })
})
