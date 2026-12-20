import { useState } from 'react'
import type { KickerPickers, PickerRow } from '../../helpers/noKickers/kickers'
import s from './noKickers.module.css'

const ALL = 'all'

export function KickerPickersView({ data, error, onPickSeason }: { data: KickerPickers | null; error: string; onPickSeason?: (season: string) => void }) {
  const [view, setView] = useState<string>(ALL)

  return (
    <section id="kicker-pickers">
      <h2 className={s.h2} style={{ marginTop: 30 }}>
        Kicker pickers
      </h2>
      <p className={s.sub}>
        Every week, the kicker each manager started is ranked against every NFL kicker who played, in this league&rsquo;s scoring. Lower is better: picking at random
        averages about 15th.
      </p>

      {error && <p className={s.error}>Couldn&rsquo;t load the kicker stats from Sleeper: {error}.</p>}
      {!data && !error && (
        <div className={s.loading}>
          <span className={s.spinner} />
          Ranking every kicker since the league began
        </div>
      )}

      {data && (
        <>
          <div className={`${s.seasons} ${s.chipsSmall}`} role="tablist" aria-label="Kicker pickers season">
            <button className={s.season} role="tab" aria-selected={view === ALL} onClick={() => setView(ALL)}>
              All time
            </button>
            {data.seasons.map((x) => (
              <button key={x.season} className={s.season} role="tab" aria-selected={view === x.season} onClick={() => setView(x.season)}>
                {x.season}
              </button>
            ))}
          </div>

          <PickerTable rows={view === ALL ? data.allTime : data.seasons.find((x) => x.season === view)?.rows || []} />

          {view !== ALL &&
            (() => {
              const k = data.seasons.find((x) => x.season === view)?.kicker
              return k ? (
                <p className={s.note}>
                  Kicker of the year: <b>{k.name}</b>
                  {k.team ? ` (${k.team})` : ''}, {Math.round(k.points)} points in {k.games} regular-season games.
                  {onPickSeason && (
                    <>
                      {' '}
                      <button className={s.linkButton} onClick={() => onPickSeason(view)}>
                        Open {view} &rarr;
                      </button>
                    </>
                  )}
                </p>
              ) : null
            })()}

          {view === ALL && (
            <>
              <h3 className={s.h3}>Year by year</h3>
              <div className={s.table}>
                {data.seasons.map((x) => {
                  const best = x.rows[0]
                  const worst = x.rows[x.rows.length - 1]
                  return (
                    <button key={x.season} className={s.seasonRow} onClick={() => setView(x.season)}>
                      <span className={s.seasonYear}>{x.season}</span>
                      <span className={s.who}>
                        <div className={s.seasonFact}>
                          <span className={s.factLabel}>Best</span>
                          <span>
                            <b>{best.manager}</b> <span className={s.muted}>{best.avgRank.toFixed(1)}</span>
                          </span>
                        </div>
                        <div className={s.seasonFact}>
                          <span className={s.factLabel}>Worst</span>
                          <span>
                            {worst.manager} <span className={s.muted}>{worst.avgRank.toFixed(1)}</span>
                          </span>
                        </div>
                        {x.kicker && (
                          <div className={s.seasonFact}>
                            <span className={s.factLabel}>Top kicker</span>
                            <span>
                              {x.kicker.name} <span className={s.muted}>{Math.round(x.kicker.points)}</span>
                            </span>
                          </div>
                        )}
                      </span>
                      <span className={s.swapArrow}>&rsaquo;</span>
                    </button>
                  )
                })}
              </div>
              <p className={s.note}>The bar under each name: the share of kickers theirs outscored in an average week. Best and worst: average weekly rank of the kicker started. Top kicker: most points in league scoring that regular season.</p>
            </>
          )}
        </>
      )}
    </section>
  )
}

function PickerTable({ rows }: { rows: PickerRow[] }) {
  return (
    <div className={s.table}>
      <div className={s.pickHead}>
        <span />
        <span />
        <span>Avg rank</span>
        <span>Top 5</span>
        <span>#1</span>
      </div>
      {rows.map((r, i) => (
        <div key={r.userId} className={s.pickRow}>
          <span className={s.pickPos}>{i + 1}</span>
          <span className={s.who}>
            <div className={s.team}>{r.manager}</div>
            <span className={s.pickBar} title={`Outscored ${Math.round(r.beatShare * 100)}% of kickers in an average week`}>
              <i style={{ width: `${r.beatShare * 100}%` }} />
            </span>
          </span>
          <span className={s.pickAvg}>{r.avgRank.toFixed(1)}</span>
          <span className={s.pickNum}>{r.top5}</span>
          <span className={s.pickNum}>{r.firsts}</span>
        </div>
      ))}
    </div>
  )
}
