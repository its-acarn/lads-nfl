import { Fragment, useState } from 'react'
import type { ComparisonRow, ComparisonSide, Finish, Mode } from '../../helpers/noKickers/types'
import s from './noKickers.module.css'

export const record = (x: ComparisonSide) => `${x.wins}-${x.losses}${x.ties ? `-${x.ties}` : ''}`
const pts = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const BADGE: Record<Exclude<Finish, null>, string> = {
  Champion: s.badgeChampion,
  'Runner-up': s.badgeRunnerup,
  Third: s.badgeThird,
  Playoffs: s.badgePlayoffs,
  'Toilet Bowl': s.badgeToilet,
}

export function FinishBadge({ finish }: { finish: Finish }) {
  if (!finish) return null
  return <span className={BADGE[finish]}>{finish === 'Toilet Bowl' ? 'Toilet Bowl' : finish}</span>
}

export function Delta({ delta }: { delta: number }) {
  if (delta === 0) return <span className={s.deltaSame}>same</span>
  return delta > 0 ? (
    <span className={s.deltaUp} aria-label={`up ${delta}`}>
      ↑{delta}
    </span>
  ) : (
    <span className={s.deltaDown} aria-label={`down ${-delta}`}>
      ↓{-delta}
    </span>
  )
}

export function StandingsTable({ rows, playoffTeams, sortBy }: { rows: ComparisonRow[]; playoffTeams: number; sortBy: Mode }) {
  const [open, setOpen] = useState<number | null>(null)
  const sorted = [...rows].sort((a, b) => a[sortBy].rank - b[sortBy].rank)
  return (
    <>
      <div className={s.table}>
        {sorted.map((r, i) => {
          const isOpen = open === r.team.rosterId
          const side = r[sortBy]
          const changed = r.real.finish !== r.noKickers.finish
          return (
            <Fragment key={r.team.rosterId}>
              {i === playoffTeams && <div className={s.cut}>playoff line</div>}
              <button className={s.row} aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.team.rosterId)}>
                <span className={s.rank}>{side.rank}</span>
                <span className={s.who}>
                  <div className={s.team}>{r.team.name}</div>
                  <div className={s.manager}>
                    {r.team.manager}
                    <FinishBadge finish={r.noKickers.finish} />
                    {changed && r.real.finish && <span className={s.wasLabel}>really {r.real.finish === 'Toilet Bowl' ? 'Toilet Bowl' : r.real.finish.toLowerCase()}</span>}
                  </div>
                </span>
                <span className={s.recs}>
                  <div className={s.recNk}>{record(r.noKickers)}</div>
                  <div className={s.recReal}>
                    really {record(r.real)} <Delta delta={r.real.rank - r.noKickers.rank} />
                  </div>
                </span>
                {isOpen && (
                  <span className={s.detail}>
                    <span className={s.stat}>
                      <div className={s.statLabel}>Real rank</div>
                      <div className={s.statValue}>{r.real.rank}</div>
                    </span>
                    <span className={s.stat}>
                      <div className={s.statLabel}>Points</div>
                      <div className={s.statValue}>{pts(r.noKickers.pointsFor)}</div>
                    </span>
                    <span className={s.stat}>
                      <div className={s.statLabel}>Kicker pts</div>
                      <div className={s.statValue}>{pts(r.kickerPoints)}</div>
                    </span>
                  </span>
                )}
              </button>
            </Fragment>
          )
        })}
      </div>
      <p className={s.note}>
        Big number: record without kickers. Underneath: the real record, and places gained or lost without kickers. Tap a team for its points.
      </p>
    </>
  )
}
