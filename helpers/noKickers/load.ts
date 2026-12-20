import { browserStorage, getJson, readCache, writeCache } from '../waivers/fetch'
import type { RawSeason } from './types'

const API = 'https://api.sleeper.app/v1'
const SEASON_KEY = (leagueId: string) => `noKickers.season.v1.${leagueId}`
const CHAIN_KEY = (rootId: string) => `noKickers.chain.v1.${rootId}`
const FOREVER = 365 * 24 * 3600 * 1000
const CHAIN_TTL = 24 * 3600 * 1000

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
