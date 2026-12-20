import type { AllTime, GameRef, ManagerSummary } from '../../helpers/noKickers/history'
import type { KickerPickers } from '../../helpers/noKickers/kickers'
import { KickerPickersView } from './KickerPickersView'
import s from './noKickers.module.css'

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const pts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
const names = (ms: ManagerSummary[]) => ms.map((m) => m.manager).join(' & ')

export function AllTimeView({
  data,
  pickers,
  pickersError,
  onPickSeason,
}: {
  data: AllTime
  pickers: KickerPickers | null
  pickersError: string
  onPickSeason: (season: string) => void
}) {
  const { managers, tidbits: t, seasons } = data
  const first = seasons[seasons.length - 1]?.season
  const last = seasons[0]?.season
  const maxGain = Math.max(...managers.map((m) => m.winsGained))
  const minGain = Math.min(...managers.map((m) => m.winsGained))
  const robbed = managers.filter((m) => m.winsGained === maxGain && maxGain > 0)
  const carried = managers.filter((m) => m.winsGained === minGain && minGain < 0)
  const scale = Math.max(1, maxGain, -minGain)
  const byShare = [...managers].sort((a, b) => b.kickerShare - a.kickerShare)
  const trophyRows = managers
    .filter((m) => m.real.titles + m.noKickers.titles + m.real.toiletBowls + m.noKickers.toiletBowls > 0)
    .sort((a, b) => b.noKickers.titles - a.noKickers.titles || b.real.titles - a.real.titles || a.manager.localeCompare(b.manager))

  return (
    <>
      <p className={s.status}>
        {first}&ndash;{last}: {plural(seasons.length, 'season')}, {t.gamesTotal} regular-season games.
      </p>

      <div className={s.verdicts}>
        <div className={`${s.verdict} ${s.champ}`}>
          <div className={s.verdictLabel}>Kickers&rsquo; best friend</div>
          <div className={s.verdictName} style={{ fontSize: fit(names(carried)) }}>
            {names(carried) || 'Nobody'}
          </div>
          <div className={s.verdictReal}>{carried.length ? `${plural(-minGain, 'win')} came from kickers` : ''}</div>
        </div>
        <div className={`${s.verdict} ${s.bowl}`}>
          <div className={s.verdictLabel}>Robbed by kickers</div>
          <div className={s.verdictName} style={{ fontSize: fit(names(robbed)) }}>
            {names(robbed) || 'Nobody'}
          </div>
          <div className={s.verdictReal}>{robbed.length ? `${plural(maxGain, 'more win')} without kickers` : ''}</div>
        </div>
      </div>

      <div className={s.bigStat}>
        <div className={s.bigNumber}>{t.gamesFlipped}</div>
        <div>
          <div className={s.bigLine}>regular-season games were decided by the kickers</div>
          <div className={s.bigSub}>
            That&rsquo;s {pct(t.gamesFlipped / t.gamesTotal)} of all {t.gamesTotal}: take the kickers away and the other team wins.
          </div>
        </div>
      </div>

      <h2 className={s.h2}>Who kickers help</h2>
      <p className={s.sub}>Regular-season wins without kickers, minus real wins, over every season played.</p>
      <div className={s.barsCard}>
        <div className={s.barsAxis}>
          <span>Helped by kickers</span>
          <span>Hurt by kickers</span>
        </div>
        {managers.map((m) => (
          <div key={m.userId} className={s.barRow}>
            <span className={s.barName}>{m.manager}</span>
            <span className={s.barTrack}>
              <span className={s.barHalf}>
                {m.winsGained < 0 && <i className={s.barNeg} style={{ width: `${(-m.winsGained / scale) * 100}%` }} />}
              </span>
              <span className={s.barMid} />
              <span className={s.barHalf}>
                {m.winsGained > 0 && <i className={s.barPos} style={{ width: `${(m.winsGained / scale) * 100}%` }} />}
              </span>
            </span>
            <span className={s.barValue} style={{ color: m.winsGained > 0 ? 'var(--up)' : m.winsGained < 0 ? 'var(--down)' : 'var(--muted)' }}>
              {m.winsGained > 0 ? `+${m.winsGained}` : m.winsGained}
            </span>
          </div>
        ))}
        <p className={s.barsNote}>
          Real record against no-kicker record:{' '}
          {managers.map((m, i) => (
            <span key={m.userId}>
              {i > 0 && ', '}
              {m.manager} {m.real.wins}&rarr;{m.noKickers.wins}
            </span>
          ))}
          .
        </p>
      </div>

      <h2 className={s.h2}>Titles and Toilet Bowls</h2>
      <p className={s.sub}>Real count, then the count without kickers.</p>
      <div className={s.table}>
        <div className={s.trophyHead}>
          <span />
          <span>Titles</span>
          <span>Toilet Bowls</span>
        </div>
        {trophyRows.map((m) => (
          <div key={m.userId} className={s.trophyRow}>
            <span className={s.team}>{m.manager}</span>
            <Swap real={m.real.titles} nk={m.noKickers.titles} good />
            <Swap real={m.real.toiletBowls} nk={m.noKickers.toiletBowls} />
          </div>
        ))}
      </div>

      <KickerPickersView data={pickers} error={pickersError} onPickSeason={onPickSeason} />

      <h2 className={s.h2} style={{ marginTop: 30 }}>
        Kicker tidbits
      </h2>
      <div className={s.tidbits}>
        {t.playoffFlips.map((g) => (
          <Tidbit
            key={`${g.season}-${g.week}-${g.winner.manager}`}
            title={g.label?.startsWith('Toilet') ? 'A Toilet Bowl game the kicker decided' : g.label === 'Final' ? 'A final the kicker decided' : 'A playoff game the kicker decided'}
          >
            <GameLine g={g} />
          </Tidbit>
        ))}
        {t.biggestSwing && (
          <Tidbit title="The biggest kicker swing">
            <GameLine g={t.biggestSwing} />
          </Tidbit>
        )}
        <Tidbit title="Best kicker week">
          <b>{pts(t.biggestKickerWeek.points)} points</b> for {t.biggestKickerWeek.manager}, {t.biggestKickerWeek.season} week {t.biggestKickerWeek.week}.
        </Tidbit>
        <Tidbit title="Worst kicker week">
          <b>{pts(t.worstKickerWeek.points)} points</b> for {t.worstKickerWeek.manager}, {t.worstKickerWeek.season} week {t.worstKickerWeek.week}.
        </Tidbit>
        <Tidbit title="Best kicker season">
          <b>{pts(t.biggestKickerSeason.points)} points</b> for {t.biggestKickerSeason.manager} in {t.biggestKickerSeason.season}.
        </Tidbit>
        <Tidbit title="Most and least kicker-reliant">
          Kickers scored <b>{pct(byShare[0].kickerShare)}</b> of {byShare[0].manager}&rsquo;s points ({byShare[0].kickerPerGame.toFixed(1)} a game), and only{' '}
          <b>{pct(byShare[byShare.length - 1].kickerShare)}</b> of {byShare[byShare.length - 1].manager}&rsquo;s.
        </Tidbit>
      </div>

      <h2 className={s.h2} style={{ marginTop: 30 }}>
        Season by season
      </h2>
      <p className={s.sub}>Tap a season to open it.</p>
      <div className={s.table}>
        {seasons.map((x) => (
          <button key={x.season} className={s.seasonRow} onClick={() => onPickSeason(x.season)}>
            <span className={s.seasonYear}>{x.season}</span>
            <span className={s.who}>
              <div className={s.seasonFact}>
                <span className={s.factLabel}>Champion</span>
                <span>{swapText(x.realChampion, x.noKickersChampion)}</span>
              </div>
              <div className={s.seasonFact}>
                <span className={s.factLabel}>Last place</span>
                <span>{swapText(x.realToiletBowl, x.noKickersToiletBowl)}</span>
              </div>
            </span>
            <span className={s.seasonFlips}>
              <b>{x.gamesFlipped}</b>
              <span>flipped</span>
            </span>
          </button>
        ))}
      </div>
      <p className={s.note}>
        Flipped: regular-season games the kickers decided. Each champion and last place shows the real one first, then the one without kickers when it changes.
      </p>
    </>
  )
}

function fit(text: string) {
  return `min(30px, calc((50vw - 46px) / ${Math.max(1, text.length * 0.5).toFixed(2)}))`
}

function swapText(real: string | null, nk: string | null) {
  if (!real && !nk) return <span className={s.muted}>still being played</span>
  if (real === nk) return <b>{real}</b>
  return (
    <>
      <span className={s.strike}>{real}</span> <b className={s.nkText}>{nk}</b>
    </>
  )
}

function Swap({ real, nk, good }: { real: number; nk: number; good?: boolean }) {
  const changed = real !== nk
  const better = good ? nk > real : nk < real
  return (
    <span className={s.swap}>
      <span className={s.swapReal}>{real}</span>
      {changed && (
        <>
          <span className={s.swapArrow}>&rarr;</span>
          <span className={s.swapNk} style={{ color: better ? 'var(--up)' : 'var(--down)' }}>
            {nk}
          </span>
        </>
      )}
    </span>
  )
}

function Tidbit({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={s.tidbit}>
      <div className={s.tidbitTitle}>{title}</div>
      <div className={s.tidbitBody}>{children}</div>
    </div>
  )
}

function GameLine({ g }: { g: GameRef }) {
  return (
    <>
      <div>
        {g.season} week {g.week}: <b>{g.winner.manager}</b> {g.label?.startsWith('Toilet') ? 'outscored' : 'beat'} {g.loser.manager}{' '}
        {g.winner.real.toFixed(2)} to {g.loser.real.toFixed(2)}.
      </div>
      <div className={s.tidbitNk}>
        Without kickers: {g.loser.manager} {g.label?.startsWith('Toilet') ? 'outscores' : 'wins'} {g.loser.noKickers.toFixed(2)} to{' '}
        {g.winner.noKickers.toFixed(2)}.
      </div>
    </>
  )
}
