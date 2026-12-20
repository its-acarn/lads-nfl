// Raw Sleeper shapes, trimmed to the fields the no-kicker league reads.

export type RawBracketGame = {
  m: number
  r: number
  p?: number
  t1: number | null
  t2: number | null
  t1_from?: { w?: number; l?: number }
  t2_from?: { w?: number; l?: number }
  w: number | null
  l: number | null
}

export type RawSeason = {
  league: {
    league_id: string
    name: string
    season: string
    status: string
    total_rosters: number
    roster_positions: string[]
    previous_league_id: string | null
    settings: { playoff_week_start: number; playoff_teams: number; last_scored_leg: number }
  }
  users: { user_id: string; display_name: string; team_name?: string | null }[]
  rosters: {
    roster_id: number
    owner_id: string | null
    settings: { wins: number; losses: number; ties: number }
  }[]
  /** Index 0 is week 1. */
  matchups: {
    roster_id: number
    matchup_id: number | null
    points: number
    starters_points: number[]
    /** A commissioner's override of the week's total, when set. */
    custom_points?: number | null
  }[][]
  winners_bracket: RawBracketGame[]
  losers_bracket: RawBracketGame[]
}

// Normalised shapes.

export type Mode = 'real' | 'noKickers'

export type Team = {
  rosterId: number
  name: string
  manager: string
  /** Sleeper user id: the same person across seasons, whatever their roster number. */
  userId: string
}

export type TeamWeek = {
  rosterId: number
  matchupId: number | null
  /** The week's total, after any commissioner override. */
  points: number
  kicker: number
  overridden: boolean
}

export type SeasonData = {
  season: string
  leagueId: string
  leagueName: string
  playoffWeekStart: number
  playoffTeams: number
  lastScoredWeek: number
  teams: Team[]
  /** Index 0 is week 1. */
  weeks: TeamWeek[][]
  winnersBracket: RawBracketGame[]
  losersBracket: RawBracketGame[]
}

export type TableRow = {
  rosterId: number
  rank: number
  wins: number
  losses: number
  ties: number
  pointsFor: number
  pointsAgainst: number
  kickerPoints: number
}

export type GameStatus = 'final' | 'live' | 'upcoming'

export type BracketGame = {
  m: number
  r: number
  /** Placement game: 1 = final (or Toilet Bowl final), 3 = third place, ... */
  p: number | null
  week: number
  t1: number | null
  t2: number | null
  s1: number | null
  s2: number | null
  status: GameStatus
  /** Who moves on: the higher scorer in the playoffs, the lower scorer in the Toilet Bowl. */
  advances: number | null
  eliminated: number | null
}

export type Brackets = { winners: BracketGame[]; losers: BracketGame[] }

export type Finish = 'Champion' | 'Runner-up' | 'Third' | 'Playoffs' | 'Toilet Bowl' | null

export type ComparisonSide = {
  rank: number
  wins: number
  losses: number
  ties: number
  pointsFor: number
  finish: Finish
}

export type ComparisonRow = {
  team: Team
  kickerPoints: number
  real: ComparisonSide
  noKickers: ComparisonSide
}
