import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { ladsLeagueId2026 } from '../config/config'
import { listSeasons, loadKickerPool, loadRawSeason, SeasonRef } from '../helpers/noKickers/load'
import { kickerPickers, KickerPickers } from '../helpers/noKickers/kickers'
import { compareSeason, lastRegularWeek, playBrackets, regularSeasonTable, toSeasonData } from '../helpers/noKickers/season'
import type { ComparisonRow, Mode, SeasonData } from '../helpers/noKickers/types'
import { StandingsTable } from '../components/noKickers/StandingsTable'
import { BracketView } from '../components/noKickers/BracketView'
import { SlopeChart } from '../components/noKickers/SlopeChart'
import { AllTimeView } from '../components/noKickers/AllTimeView'
import { allTime, AllTime } from '../helpers/noKickers/history'
import { display, sans } from '../components/noKickers/fonts'
import s from '../components/noKickers/noKickers.module.css'
import useStartup from '../helpers/hooks/useStartup'

// The newest LadsLadsLads season; every earlier one is found from here.
const ROOT_LEAGUE_ID = ladsLeagueId2026
const ALL = 'all'
const VIEWS = ['table', 'playoffs', 'toilet-bowl'] as const
type View = (typeof VIEWS)[number]
const VIEW_LABEL: Record<View, string> = { table: 'Table', playoffs: 'Playoffs', 'toilet-bowl': 'Toilet Bowl' }

function ModeSwitch({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <div className={s.segSmall} role="tablist">
      {(['noKickers', 'real'] as Mode[]).map((m) => (
        <button key={m} role="tab" data-mode={m} aria-selected={value === m} onClick={() => onChange(m)}>
          {m === 'noKickers' ? 'No kickers' : 'Real'}
        </button>
      ))}
    </div>
  )
}

// The cards are half the screen wide; shrink long names to fit on one line.
function fitName(name: string) {
  return `min(30px, calc((50vw - 46px) / ${(name.length * 0.5).toFixed(2)}))`
}

function Verdicts({ rows }: { rows: ComparisonRow[] }) {
  const find = (k: 'real' | 'noKickers', f: string) => rows.find((r) => r[k].finish === f)
  const card = (kind: 'champ' | 'bowl', label: string, finish: string, undecidedLabel: string, seedRank: number) => {
    const nk = find('noKickers', finish)
    const real = find('real', finish)
    // Before the brackets finish, show who tops (or props up) the no-kicker table.
    const seed = rows.find((r) => r.noKickers.rank === seedRank)
    const shown = nk ?? seed
    const same = nk && real && nk.team.rosterId === real.team.rosterId
    return (
      <div className={`${s.verdict} ${s[kind]}`}>
        <div className={s.verdictLabel}>{nk ? label : undecidedLabel}</div>
        <div className={s.verdictName} style={{ fontSize: fitName(shown?.team.manager ?? '') }}>
          {shown?.team.manager}
        </div>
        <div className={s.verdictReal}>
          {same ? (
            <span className={s.same}>Same as real life</span>
          ) : real ? (
            <span>
              Really <b>{real.team.manager}</b>
            </span>
          ) : (
            <span>Playoffs still being played</span>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className={s.verdicts}>
      {card('champ', 'Champion without kickers', 'Champion', 'Top seed without kickers', 1)}
      {card('bowl', 'Last place without kickers', 'Toilet Bowl', 'Bottom without kickers', rows.length)}
    </div>
  )
}

const League = () => {
  // This page loads its own data. Age, Weight, Trades and Teams read the shared
  // store that useStartup fills, and send visitors here when it is empty, so keep
  // filling it.
  useStartup()
  const router = useRouter()
  const [seasons, setSeasons] = useState<SeasonRef[]>([])
  const [selected, setSelected] = useState<string>('')
  const [data, setData] = useState<SeasonData | null>(null)
  const [history, setHistory] = useState<AllTime | null>(null)
  const [pickers, setPickers] = useState<KickerPickers | null>(null)
  const [pickersError, setPickersError] = useState<string>('')
  const [error, setError] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<Mode>('noKickers')
  const [bracketMode, setBracketMode] = useState<Mode>('noKickers')

  useEffect(() => {
    listSeasons(ROOT_LEAGUE_ID)
      .then((list) => {
        setSeasons(list)
        const fromUrl = typeof router.query.season === 'string' ? router.query.season : ''
        setSelected(fromUrl === ALL || list.some((x) => x.season === fromUrl) ? fromUrl : list[0]?.season ?? '')
      })
      .catch((e) => {
        setError(e.message)
        setLoading(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady])

  useEffect(() => {
    if (selected !== ALL || seasons.length === 0) return
    if (history) return setLoading(false)
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all(seasons.map((x) => loadRawSeason(x.leagueId)))
      .then((raws) => {
        if (cancelled) return
        const all = raws.map(toSeasonData)
        setHistory(allTime(all))
        // Kicker stats come from a second feed; the rest of the page shows while they load.
        Promise.all(all.map((x) => loadKickerPool(x.leagueId, lastRegularWeek(x))))
          .then((pools) => setPickers(kickerPickers(all, pools)))
          .catch((e) => setPickersError(e.message))
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, seasons])

  useEffect(() => {
    const ref = seasons.find((x) => x.season === selected)
    if (!ref) return
    let cancelled = false
    setLoading(true)
    setError('')
    loadRawSeason(ref.leagueId)
      .then((raw) => !cancelled && setData(toSeasonData(raw)))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [selected, seasons])

  const viewParam = typeof router.query.view === 'string' ? router.query.view : ''
  const view: View = (VIEWS as readonly string[]).includes(viewParam) ? (viewParam as View) : 'table'
  const setQuery = (q: Record<string, string>) =>
    router.replace({ pathname: router.pathname, query: { ...router.query, ...q } }, undefined, { shallow: true, scroll: false })
  const pick = (season: string) => {
    setSelected(season)
    setQuery({ season })
  }

  const model = useMemo(() => {
    if (!data) return null
    const rows = compareSeason(data)
    return {
      rows,
      brackets: { real: playBrackets(data, 'real'), noKickers: playBrackets(data, 'noKickers') },
      rankOf: {
        real: new Map(regularSeasonTable(data, 'real').map((r) => [r.rosterId, r.rank])),
        noKickers: new Map(rows.map((r) => [r.team.rosterId, r.noKickers.rank])),
      },
    }
  }, [data])

  const regWeeks = data ? lastRegularWeek(data) : 0
  const regTotal = data ? data.playoffWeekStart - 1 : 0
  const kind = view === 'playoffs' ? 'winners' : 'losers'

  return (
    <div className={`${s.page} ${display.variable} ${sans.variable}`}>
      <Head>
        <title>No Kickers League</title>
        <meta name="theme-color" content="#f2f3ef" />
      </Head>
      <div className={s.wrap}>
        <header className={s.masthead}>
          <h1 className={s.title}>No Kickers League</h1>
          <p className={s.lede}>
            Every LadsLadsLads season replayed with the kicker&rsquo;s points taken off every score. Same teams, same weeks, different winners.
          </p>
        </header>

        <div className={s.seasons} role="tablist" aria-label="Season">
          <button className={s.season} role="tab" aria-selected={selected === ALL} onClick={() => pick(ALL)}>
            All time
          </button>
          {seasons.map((x) => (
            <button key={x.season} className={s.season} role="tab" aria-selected={x.season === selected} onClick={() => pick(x.season)}>
              {x.season}
            </button>
          ))}
        </div>

        {error && <p className={s.error}>Couldn&rsquo;t load the league from Sleeper: {error}. Refresh the page to try again.</p>}

        {loading && !error && (
          <div className={s.loading}>
            <span className={s.spinner} />
            {selected === ALL ? 'Loading every season from Sleeper' : `Loading ${selected || 'the league'} from Sleeper`}
          </div>
        )}

        {!loading && selected === ALL && history && (
          <AllTimeView
            data={history}
            pickers={pickers}
            pickersError={pickersError}
            onPickSeason={(season) => {
              pick(season)
              window.scrollTo({ top: 0 })
            }}
          />
        )}

        {!loading && selected !== ALL && data && model && (
          <>
            <p className={s.status}>
              {regWeeks < regTotal
                ? `${data.season} so far: week ${regWeeks} of a ${regTotal}-week regular season.`
                : `${data.season}: ${regTotal}-week regular season, then ${data.playoffTeams}-team playoffs.`}
            </p>

            <Verdicts rows={model.rows} />

            <nav className={s.tabs}>
              <div className={s.seg} role="tablist">
                {VIEWS.map((v) => (
                  <button key={v} role="tab" aria-selected={view === v} onClick={() => setQuery({ view: v })}>
                    {VIEW_LABEL[v]}
                  </button>
                ))}
              </div>
            </nav>

            {view === 'table' ? (
              <>
                <h2 className={s.h2}>The table, rewritten</h2>
                <p className={s.sub}>Each line joins a team&rsquo;s real finish to its finish without kickers. Tap one to follow it.</p>
                <SlopeChart rows={model.rows} playoffTeams={data.playoffTeams} />
                <div className={s.toolbar}>
                  <span className={s.toolbarNote}>Rank by</span>
                  <ModeSwitch value={sortBy} onChange={setSortBy} />
                </div>
                <StandingsTable rows={model.rows} playoffTeams={data.playoffTeams} sortBy={sortBy} />
              </>
            ) : (
              <>
                <div className={s.toolbar}>
                  <span className={s.toolbarNote}>{bracketMode === 'noKickers' ? 'Seeded and scored without kickers' : 'As it really happened'}</span>
                  <ModeSwitch value={bracketMode} onChange={setBracketMode} />
                </div>
                <BracketView games={model.brackets[bracketMode][kind]} teams={data.teams} rankOf={model.rankOf[bracketMode]} kind={kind} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default League
