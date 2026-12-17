const DEFAULT_PLAYOFF_WEEK_START = 15

/**
 * The last week whose results count towards the regular-season table: the
 * last completed NFL week, but never past the week before the league's
 * playoffs start (playoff weeks pair teams differently, or not at all).
 */
export function lastRegularSeasonWeek(nflWeek: number, playoffWeekStart: number | undefined): number {
  const regularSeasonEnd = (playoffWeekStart || DEFAULT_PLAYOFF_WEEK_START) - 1
  return Math.max(0, Math.min(nflWeek - 1, regularSeasonEnd))
}

/**
 * Saved league data is reused only when it is for the same league and was
 * fetched after the latest completed week.
 */
export function needsRefetch(
  saved: { leagueId: string | undefined; lastFetchedWeek: number },
  current: { leagueId: string; completedWeek: number }
): boolean {
  return saved.leagueId !== current.leagueId || saved.lastFetchedWeek !== current.completedWeek
}
