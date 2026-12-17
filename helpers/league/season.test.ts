import { describe, expect, it } from 'vitest'
import { lastRegularSeasonWeek, needsRefetch } from './season'

describe('lastRegularSeasonWeek', () => {
  it('counts every completed week during the regular season', () => {
    // NFL week 10 in progress, playoffs start week 15: weeks 1-9 are done
    expect(lastRegularSeasonWeek(10, 15)).toBe(9)
  })

  it('stops at the week before the playoffs start', () => {
    // NFL week 16 in progress, Lads playoffs started week 15: count 1-14 only
    expect(lastRegularSeasonWeek(16, 15)).toBe(14)
    expect(lastRegularSeasonWeek(18, 15)).toBe(14)
  })

  it('falls back to week 14 when the league has no playoff start', () => {
    expect(lastRegularSeasonWeek(17, undefined)).toBe(14)
  })

  it('never goes below zero before week 1 is played', () => {
    expect(lastRegularSeasonWeek(1, 15)).toBe(0)
    expect(lastRegularSeasonWeek(0, 15)).toBe(0)
  })
})

describe('needsRefetch', () => {
  const LADS_2026 = '1325817907900354560'
  const LADS_2024 = '1050764486069710848'

  it('refetches when the saved data is from another league', () => {
    expect(needsRefetch({ leagueId: LADS_2024, lastFetchedWeek: 14 }, { leagueId: LADS_2026, completedWeek: 14 })).toBe(true)
  })

  it('refetches when nothing has been saved yet', () => {
    expect(needsRefetch({ leagueId: undefined, lastFetchedWeek: 0 }, { leagueId: LADS_2026, completedWeek: 14 })).toBe(true)
  })

  it('refetches when a new week has completed', () => {
    expect(needsRefetch({ leagueId: LADS_2026, lastFetchedWeek: 13 }, { leagueId: LADS_2026, completedWeek: 14 })).toBe(true)
  })

  it('keeps saved data when league and week both match', () => {
    expect(needsRefetch({ leagueId: LADS_2026, lastFetchedWeek: 14 }, { leagueId: LADS_2026, completedWeek: 14 })).toBe(false)
  })
})
