import type { BracketGame, Team } from '../../helpers/noKickers/types'
import s from './noKickers.module.css'

const PLACE: Record<'winners' | 'losers', Record<number, string>> = {
  winners: { 1: 'Final', 3: 'Third place', 5: 'Fifth place', 7: 'Seventh place' },
  losers: { 1: 'Toilet Bowl final', 3: 'Consolation', 5: 'Consolation', 7: 'Consolation' },
}

function roundName(r: number, rounds: number) {
  const fromEnd = rounds - r
  return fromEnd === 0 ? 'Finals' : fromEnd === 1 ? 'Semi-finals' : fromEnd === 2 ? 'Quarter-finals' : `Round ${r}`
}

export function BracketView({
  games,
  teams,
  rankOf,
  kind,
}: {
  games: BracketGame[]
  teams: Team[]
  rankOf: Map<number, number>
  kind: 'winners' | 'losers'
}) {
  if (games.length === 0) return <p className={s.empty}>Sleeper has no bracket for this season.</p>
  const rounds = Math.max(...games.map((g) => g.r))
  return (
    <div>
      {kind === 'losers' && (
        <p className={s.bowlNote}>In the Toilet Bowl the lower score goes through. Lose the final and you finish last.</p>
      )}
      {Array.from({ length: rounds }, (_, i) => {
        const round = games.filter((g) => g.r === i + 1).sort((a, b) => (a.p ?? 0) - (b.p ?? 0) || a.m - b.m)
        return (
          <section key={i} className={s.round}>
            <div className={s.roundHead}>
              <span className={s.roundName}>{roundName(i + 1, rounds)}</span>
              <span className={s.roundWeek}>Week {round[0]?.week}</span>
            </div>
            <div className={s.games}>
              {round.map((g) => (
                <Game key={g.m} game={g} teams={teams} rankOf={rankOf} kind={kind} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function Game({ game, teams, rankOf, kind }: { game: BracketGame; teams: Team[]; rankOf: Map<number, number>; kind: 'winners' | 'losers' }) {
  const label = game.p != null ? PLACE[kind][game.p] : null
  const final = game.p === 1
  const cls = final ? (kind === 'winners' ? s.gameFinal : s.gameBowlFinal) : s.game
  return (
    <div className={cls}>
      {(label || game.status !== 'final') && (
        <div className={s.gameTop}>
          <span>{label}</span>
          {game.status === 'live' && <span className={s.live}>Live</span>}
          {game.status === 'upcoming' && <span className={s.toPlay}>To play</span>}
        </div>
      )}
      <Side id={game.t1} score={game.s1} game={game} teams={teams} rankOf={rankOf} kind={kind} />
      <Side id={game.t2} score={game.s2} game={game} teams={teams} rankOf={rankOf} kind={kind} />
    </div>
  )
}

function tagFor(game: BracketGame, kind: 'winners' | 'losers'): string {
  if (game.p === 1) return kind === 'winners' ? 'Champion' : 'Last place'
  if (game.p == null) return 'Through'
  return kind === 'winners' ? 'Wins' : ''
}

function Side({
  id,
  score,
  game,
  teams,
  rankOf,
  kind,
}: {
  id: number | null
  score: number | null
  game: BracketGame
  teams: Team[]
  rankOf: Map<number, number>
  kind: 'winners' | 'losers'
}) {
  const team = id != null ? teams.find((t) => t.rosterId === id) : undefined
  const through = game.advances != null && game.advances === id
  const out = game.eliminated != null && game.eliminated === id
  const tag = through ? tagFor(game, kind) : ''
  return (
    <div className={out ? s.sideOut : s.side}>
      <span className={s.seed} title="Seed">
        {id != null ? rankOf.get(id) : ''}
      </span>
      <span style={{ minWidth: 0 }}>
        <div className={s.sideName} style={{ color: team ? undefined : 'var(--muted)' }}>
          {team?.name ?? 'To be decided'}
        </div>
        {team && (
          <div className={s.sideManager}>
            {team.manager}
            {tag && (
              <span className={s.moves} style={{ color: kind === 'winners' ? 'var(--up)' : 'var(--bowl)' }}>
                {tag}
              </span>
            )}
          </div>
        )}
      </span>
      <span className={s.score} style={{ color: through ? 'var(--ink)' : 'var(--muted)' }}>
        {score != null ? score.toFixed(2) : '–'}
      </span>
    </div>
  )
}
