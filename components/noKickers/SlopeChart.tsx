import { useState } from 'react'
import type { ComparisonRow } from '../../helpers/noKickers/types'
import s from './noKickers.module.css'

const ROW = 30
const TOP = 12
const X_REAL = 40
const X_NK = 196
const W = 344

/** Each team's real finish on the left, its no-kicker finish on the right. */
export function SlopeChart({ rows, playoffTeams }: { rows: ComparisonRow[]; playoffTeams: number }) {
  const [focus, setFocus] = useState<number | null>(null)
  const h = TOP * 2 + ROW * (rows.length - 1)
  const y = (rank: number) => TOP + (rank - 1) * ROW
  const colour = (r: ComparisonRow) => {
    const d = r.real.rank - r.noKickers.rank
    return d > 0 ? 'var(--up)' : d < 0 ? 'var(--down)' : 'var(--real)'
  }
  const toggle = (id: number) => setFocus(focus === id ? null : id)
  const cutY = y(playoffTeams) + ROW / 2

  return (
    <div className={s.slopeCard}>
      <div className={s.slopeAxis}>
        <span className={s.r}>Real finish</span>
        <span className={s.n}>Without kickers</span>
      </div>
      <svg className={s.slope} viewBox={`0 0 ${W} ${h}`} role="img" aria-label="Each team's real league position joined to its position without kickers">
        <line x1={X_REAL - 22} x2={W} y1={cutY} y2={cutY} stroke="var(--nk)" strokeDasharray="4 4" opacity={0.35} />
        {rows.map((r) => {
          const id = r.team.rosterId
          const dim = focus != null && focus !== id
          const on = focus === id
          return (
            <g key={id} opacity={dim ? 0.15 : 1} style={{ transition: 'opacity .15s' }}>
              <line
                x1={X_REAL}
                y1={y(r.real.rank)}
                x2={X_NK}
                y2={y(r.noKickers.rank)}
                stroke={colour(r)}
                strokeWidth={on ? 4 : 2.25}
                strokeLinecap="round"
              />
              <line
                x1={X_REAL}
                y1={y(r.real.rank)}
                x2={X_NK}
                y2={y(r.noKickers.rank)}
                stroke="transparent"
                strokeWidth={16}
                onClick={() => toggle(id)}
                style={{ cursor: 'pointer' }}
              />
              <circle cx={X_REAL} cy={y(r.real.rank)} r={on ? 5 : 3.5} fill="var(--real)" />
              <circle cx={X_NK} cy={y(r.noKickers.rank)} r={on ? 5 : 3.5} fill="var(--nk)" />
              <text x={X_REAL - 12} y={y(r.real.rank) + 4} textAnchor="end" fontSize={12} fontWeight={700} fill="var(--real)">
                {r.real.rank}
              </text>
              <g
                className={s.slopeName}
                tabIndex={0}
                role="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle(id))}
              >
                <rect x={X_NK + 6} y={y(r.noKickers.rank) - ROW / 2} width={W - X_NK - 6} height={ROW} fill="transparent" />
                <text x={X_NK + 12} y={y(r.noKickers.rank) + 4} fontSize={12} fontWeight={700} fill="var(--nk)">
                  {r.noKickers.rank}
                </text>
                <text x={X_NK + 32} y={y(r.noKickers.rank) + 4} fontSize={13} fontWeight={on ? 700 : 500} fill="var(--ink)">
                  {truncate(r.team.manager, 16)}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
      <div className={s.legend}>
        <span>
          <i style={{ background: 'var(--up)' }} />
          Better without kickers
        </span>
        <span>
          <i style={{ background: 'var(--down)' }} />
          Worse without kickers
        </span>
        <span>
          <i style={{ background: 'repeating-linear-gradient(90deg, var(--nk) 0 4px, transparent 4px 8px)', opacity: 0.6 }} />
          Playoff line
        </span>
      </div>
    </div>
  )
}

function truncate(t: string, n: number) {
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}
