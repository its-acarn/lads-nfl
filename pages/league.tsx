import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { Box, Button, HStack, SimpleGrid, Spinner, Tab, TabList, TabPanel, TabPanels, Tabs, Text, VStack } from '@chakra-ui/react'
import { bungeeShade } from './_app'
import { ladsLeagueId2026 } from '../config/config'
import { listSeasons, loadRawSeason, SeasonRef } from '../helpers/noKickers/load'
import { compareSeason, lastRegularWeek, playBrackets, regularSeasonTable, toSeasonData } from '../helpers/noKickers/season'
import type { ComparisonRow, Mode, SeasonData } from '../helpers/noKickers/types'
import { StandingsTable, FinishTag } from '../components/noKickers/StandingsTable'
import { BracketView } from '../components/noKickers/BracketView'
import useStartup from '../helpers/hooks/useStartup'

// The newest LadsLadsLads season; every earlier one is found from here.
const ROOT_LEAGUE_ID = ladsLeagueId2026

function ModeToggle({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  return (
    <HStack bg="#141414" p="3px" rounded="full" spacing={0} border="1px solid #262626">
      {(['noKickers', 'real'] as Mode[]).map((m) => (
        <Button
          key={m}
          size="xs"
          h="30px"
          px={4}
          rounded="full"
          bg={value === m ? 'white' : 'transparent'}
          color={value === m ? 'black' : '#aaa'}
          _hover={{}}
          _active={{}}
          onClick={() => onChange(m)}
        >
          {m === 'noKickers' ? 'No kickers' : 'Real'}
        </Button>
      ))}
    </HStack>
  )
}

function Highlight({ label, name, sub, finish }: { label: string; name: string; sub?: string; finish?: 'Champion' | 'Toilet Bowl' }) {
  return (
    <Box bg="#121212" border="1px solid #262626" rounded="lg" p={3} minW={0}>
      <Text fontSize="10px" color="#888" textTransform="uppercase" letterSpacing=".08em" mb={1}>
        {label}
      </Text>
      <Text color="white" fontWeight={800} fontSize="md" noOfLines={2} lineHeight={1.15}>
        {name}
      </Text>
      {sub && (
        <Text fontSize="xs" color="#888" mt={1} noOfLines={2}>
          {sub}
        </Text>
      )}
      {finish && <Box mt={1.5}><FinishTag finish={finish} /></Box>}
    </Box>
  )
}

function Highlights({ rows }: { rows: ComparisonRow[] }) {
  const who = (k: 'real' | 'noKickers', f: string) => rows.find((r) => r[k].finish === f)
  const champ = who('noKickers', 'Champion')
  const realChamp = who('real', 'Champion')
  const toilet = who('noKickers', 'Toilet Bowl')
  const realToilet = who('real', 'Toilet Bowl')
  const byDelta = [...rows].sort((a, b) => b.real.rank - b.noKickers.rank - (a.real.rank - a.noKickers.rank))
  const robbed = byDelta[0]
  const carried = byDelta[byDelta.length - 1]
  const same = (a?: ComparisonRow, b?: ComparisonRow) => a && b && a.team.rosterId === b.team.rosterId
  return (
    <SimpleGrid columns={2} spacing={2.5} px={3} w="100%">
      <Highlight
        label="Champion, no kickers"
        name={champ?.team.manager ?? 'Still to play'}
        sub={realChamp ? (same(champ, realChamp) ? 'Same as the real one' : `Real: ${realChamp.team.manager}`) : undefined}
      />
      <Highlight
        label="Toilet Bowl, no kickers"
        name={toilet?.team.manager ?? 'Still to play'}
        sub={realToilet ? (same(toilet, realToilet) ? 'Same as the real one' : `Real: ${realToilet.team.manager}`) : undefined}
      />
      {robbed && robbed.real.rank !== robbed.noKickers.rank && (
        <Highlight
          label="Robbed by kickers"
          name={robbed.team.manager}
          sub={`${ordinal(robbed.real.rank)} for real, ${ordinal(robbed.noKickers.rank)} without kickers`}
        />
      )}
      {carried && carried.real.rank !== carried.noKickers.rank && (
        <Highlight
          label="Carried by kickers"
          name={carried.team.manager}
          sub={`${ordinal(carried.real.rank)} for real, ${ordinal(carried.noKickers.rank)} without kickers`}
        />
      )}
    </SimpleGrid>
  )
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'],
    v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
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
  const [error, setError] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<Mode>('noKickers')
  const [bracketMode, setBracketMode] = useState<Mode>('noKickers')

  useEffect(() => {
    listSeasons(ROOT_LEAGUE_ID)
      .then((list) => {
        setSeasons(list)
        const fromUrl = typeof router.query.season === 'string' ? router.query.season : ''
        setSelected(list.some((s) => s.season === fromUrl) ? fromUrl : list[0]?.season ?? '')
      })
      .catch((e) => {
        setError(e.message)
        setLoading(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady])

  useEffect(() => {
    const ref = seasons.find((s) => s.season === selected)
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

  const VIEWS = ['table', 'playoffs', 'toilet-bowl']
  const viewIndex = Math.max(0, VIEWS.indexOf(typeof router.query.view === 'string' ? router.query.view : ''))
  const setQuery = (q: Record<string, string>) =>
    router.replace({ pathname: router.pathname, query: { ...router.query, ...q } }, undefined, { shallow: true })
  const pick = (season: string) => {
    setSelected(season)
    setQuery({ season })
  }

  const view = useMemo(() => {
    if (!data) return null
    const rows = compareSeason(data)
    const brackets = { real: playBrackets(data, 'real'), noKickers: playBrackets(data, 'noKickers') }
    const rankOf = {
      real: new Map(regularSeasonTable(data, 'real').map((r) => [r.rosterId, r.rank])),
      noKickers: new Map(rows.map((r) => [r.team.rosterId, r.noKickers.rank])),
    }
    return { rows, brackets, rankOf }
  }, [data])

  const regWeeks = data ? lastRegularWeek(data) : 0
  const regTotal = data ? data.playoffWeekStart - 1 : 0

  return (
    <VStack bg="primary" minH="100vh" w="100%" maxW="720px" mx="auto" spacing={4} align="stretch" pb={10}>
      <VStack align="flex-start" spacing={1} px={3} pt={5}>
        <Text fontSize="30px" lineHeight={1.1} color="white" className={bungeeShade.className}>
          No Kickers League
        </Text>
        <Text fontSize="sm" color="#999">
          Every LadsLadsLads season replayed with the kicker&rsquo;s points taken out: the table, the playoffs and the Toilet Bowl.
        </Text>
      </VStack>

      <HStack
        spacing={2}
        overflowX="auto"
        px={3}
        sx={{ '&::-webkit-scrollbar': { display: 'none' } }}
        role="tablist"
        aria-label="Season"
      >
        {seasons.map((s) => (
          <Button
            key={s.season}
            role="tab"
            aria-selected={s.season === selected}
            size="sm"
            minW="64px"
            h="36px"
            rounded="full"
            flexShrink={0}
            bg={s.season === selected ? 'white' : '#141414'}
            color={s.season === selected ? 'black' : '#bbb'}
            border="1px solid"
            borderColor={s.season === selected ? 'white' : '#2a2a2a'}
            _hover={{}}
            _active={{ transform: 'scale(.97)' }}
            onClick={() => pick(s.season)}
          >
            {s.season}
          </Button>
        ))}
      </HStack>

      {error && (
        <Text color="#F87171" px={3}>
          Couldn&rsquo;t reach Sleeper ({error}). Refresh to try again.
        </Text>
      )}

      {loading && !error && (
        <HStack px={3} spacing={3}>
          <Spinner size="sm" color="white" />
          <Text color="#999">Fetching {selected || 'the league'} from Sleeper&hellip;</Text>
        </HStack>
      )}

      {!loading && data && view && (
        <>
          <Text fontSize="xs" color="#777" px={3}>
            {data.leagueName} {data.season} &middot;{' '}
            {regWeeks < regTotal ? `regular season through week ${regWeeks} of ${regTotal}` : `${regTotal}-week regular season, ${data.playoffTeams}-team playoffs`}
          </Text>

          <Highlights rows={view.rows} />

          <Tabs variant="unstyled" isLazy index={viewIndex} onChange={(i) => setQuery({ view: VIEWS[i] })}>
            <TabList px={3} gap={1} borderBottom="1px solid #222">
              {['Table', 'Playoffs', 'Toilet Bowl'].map((t) => (
                <Tab
                  key={t}
                  fontSize="sm"
                  fontWeight={600}
                  color="#888"
                  px={3}
                  py={2.5}
                  _selected={{ color: 'white', boxShadow: 'inset 0 -2px 0 white' }}
                >
                  {t}
                </Tab>
              ))}
            </TabList>
            <TabPanels>
              <TabPanel px={0} pt={3}>
                <HStack px={3} pb={1} justify="space-between">
                  <Text fontSize="xs" color="#777">
                    Sort by
                  </Text>
                  <ModeToggle value={sortBy} onChange={setSortBy} />
                </HStack>
                <StandingsTable rows={view.rows} playoffTeams={data.playoffTeams} sortBy={sortBy} />
                <Text fontSize="xs" color="#666" px={3} pt={3}>
                  Ranked by record, then points for. Tap a team for its points. +/- is places gained without kickers. A filled tag is
                  the finish without kickers; an outlined one is the real finish, shown when it&rsquo;s different.
                </Text>
              </TabPanel>
              {(['winners', 'losers'] as const).map((kind) => (
                <TabPanel key={kind} px={0} pt={3}>
                  <HStack px={3} pb={3} justify="space-between">
                    <Text fontSize="xs" color="#777">
                      {bracketMode === 'noKickers' ? 'Seeded and scored without kickers' : 'What really happened'}
                    </Text>
                    <ModeToggle value={bracketMode} onChange={setBracketMode} />
                  </HStack>
                  <BracketView
                    games={view.brackets[bracketMode][kind]}
                    teams={data.teams}
                    rankOf={view.rankOf[bracketMode]}
                    kind={kind}
                  />
                </TabPanel>
              ))}
            </TabPanels>
          </Tabs>
        </>
      )}
    </VStack>
  )
}

export default League
