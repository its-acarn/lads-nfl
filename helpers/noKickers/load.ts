import { browserStorage, getJson, readCache, writeCache } from '../waivers/fetch'
import { kickerPoints, KickerPool, PoolKicker } from './kickers'
import type { RawSeason } from './types'

const API = 'https://api.sleeper.app/v1'
const SEASON_KEY = (leagueId: string) => `noKickers.season.v1.${leagueId}`
const CHAIN_KEY = (rootId: string) => `noKickers.chain.v1.${rootId}`
const FOREVER = 365 * 24 * 3600 * 1000
const CHAIN_TTL = 24 * 3600 * 1000
const STATS_API = 'https://api.sleeper.com/stats/nfl'
const POOL_KEY = (leagueId: string) => `noKickers.kickers.v1.${leagueId}`
const POOL_TTL = 6 * 3600 * 1000

export type SeasonRef = { season: string; leagueId: string }

/** Every season of the league, newest first, by walking previous_league_id. */
export async function listSeasons(rootLeagueId: string): Promise<SeasonRef[]> {
  const storage = browserStorage()
  const cached = readCache<SeasonRef[]>(storage, CHAIN_KEY(rootLeagueId), CHAIN_TTL, Date.now())
  if (cached) return cached.value
  const out: SeasonRef[] = []
  let id: string | null = rootLeagueId
  while (id && id !== '0' && out.length < 20) {
    const league: any = await getJson(`${API}/league/${id}`)
    out.push({ season: league.season, leagueId: league.league_id })
    id = league.previous_league_id
  }
  writeCache(storage, CHAIN_KEY(rootLeagueId), out, Date.now())
  return out
}

/** One season's league, teams, weekly scores and brackets. Finished seasons are cached for good. */
export async function loadRawSeason(leagueId: string): Promise<RawSeason> {
  const storage = browserStorage()
  const cached = readCache<RawSeason>(storage, SEASON_KEY(leagueId), FOREVER, Date.now())
  if (cached) return cached.value

  const weeks = Array.from({ length: 17 }, (_, i) => getJson(`${API}/league/${leagueId}/matchups/${i + 1}`))
  const [league, users, rosters, winners, losers, ...matchups] = await Promise.all([
    getJson(`${API}/league/${leagueId}`),
    getJson(`${API}/league/${leagueId}/users`),
    getJson(`${API}/league/${leagueId}/rosters`),
    getJson(`${API}/league/${leagueId}/winners_bracket`),
    getJson(`${API}/league/${leagueId}/losers_bracket`),
    ...weeks,
  ])

  const raw: RawSeason = {
    league: {
      league_id: league.league_id,
      name: league.name,
      season: league.season,
      status: league.status,
      total_rosters: league.total_rosters,
      roster_positions: league.roster_positions,
      previous_league_id: league.previous_league_id,
      settings: {
        playoff_week_start: league.settings?.playoff_week_start,
        playoff_teams: league.settings?.playoff_teams,
        last_scored_leg: league.settings?.last_scored_leg,
      },
    },
    users: (users || []).map((u: any) => ({
      user_id: u.user_id,
      display_name: u.display_name,
      team_name: u.metadata?.team_name ?? null,
    })),
    rosters: (rosters || []).map((r: any) => ({
      roster_id: r.roster_id,
      owner_id: r.owner_id,
      settings: { wins: r.settings?.wins, losses: r.settings?.losses, ties: r.settings?.ties },
    })),
    matchups: matchups.map((week: any[]) =>
      (week || []).map((m: any) => ({
        roster_id: m.roster_id,
        matchup_id: m.matchup_id,
        points: m.points,
        starters_points: m.starters_points || [],
        custom_points: m.custom_points ?? null,
      }))
    ),
    winners_bracket: winners || [],
    losers_bracket: losers || [],
  }
  if (league.status === 'complete') writeCache(storage, SEASON_KEY(leagueId), raw, Date.now())
  return raw
}

/**
 * Every NFL kicker who played in each regular-season week, scored with the
 * league's own kicker settings. Finished seasons are cached for good.
 */
export async function loadKickerPool(leagueId: string, lastWeek: number): Promise<KickerPool> {
  const storage = browserStorage()
  const cached = readCache<KickerPool & { complete: boolean }>(storage, POOL_KEY(leagueId), FOREVER, Date.now())
  if (cached && cached.value.weeks.length >= lastWeek && (cached.value.complete || Date.now() - cached.savedAt < POOL_TTL)) return cached.value

  const league: any = await getJson(`${API}/league/${leagueId}`)
  const scoring: Record<string, number> = {}
  for (const [k, v] of Object.entries(league.scoring_settings || {})) if (/^(fg|xp)/.test(k)) scoring[k] = Number(v)
  const weeks = await Promise.all(
    Array.from({ length: lastWeek }, (_, i) =>
      getJson(`${STATS_API}/${league.season}/${i + 1}?season_type=regular&position[]=K`).then((rows: any[]) =>
        (rows || [])
          .filter((r) => r?.stats?.gp)
          .map(
            (r): PoolKicker => ({
              id: String(r.player_id),
              name: [r.player?.first_name, r.player?.last_name].filter(Boolean).join(' ') || String(r.player_id),
              team: r.team ?? null,
              points: kickerPoints(r.stats, scoring),
            })
          )
      )
    )
  )
  const pool = { season: league.season, weeks, complete: league.status === 'complete' }
  writeCache(storage, POOL_KEY(leagueId), pool, Date.now())
  return pool
}
