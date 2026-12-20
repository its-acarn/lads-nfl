import { Box, HStack, Text, VStack } from '@chakra-ui/react'
import type { BracketGame, Team } from '../../helpers/noKickers/types'

const PLACE_WINNERS: Record<number, string> = { 1: 'Final', 3: 'Third place', 5: 'Fifth place', 7: 'Seventh place' }
const PLACE_LOSERS: Record<number, string> = { 1: 'Toilet Bowl final', 3: 'Consolation', 5: 'Consolation', 7: 'Consolation' }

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
  if (games.length === 0) return <Text color="#888" px={3}>No bracket on Sleeper for this season.</Text>
  const rounds = Math.max(...games.map((g) => g.r))
  const byRound = Array.from({ length: rounds }, (_, i) => games.filter((g) => g.r === i + 1).sort((a, b) => (a.p ?? 0) - (b.p ?? 0) || a.m - b.m))
  return (
    <Box w="100%">
      {kind === 'losers' && (
        <Text fontSize="xs" color="#888" px={3} pb={2}>
          The lower score moves on. Lose the final and you&rsquo;re the Toilet Bowl champion: last place.
        </Text>
      )}
      <Box
        display="flex"
        alignItems="flex-start"
        gap={3}
        overflowX="auto"
        pb={3}
        sx={{
          paddingInline: '12px',
          scrollPaddingInline: '12px',
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
          '&::-webkit-scrollbar': { display: 'none' },
          '&::after': { content: '""', flex: '0 0 1px' },
        }}
      >
        {byRound.map((round, i) => (
          <VStack key={i} minW="78%" maxW="300px" flexShrink={0} align="stretch" spacing={2.5} sx={{ scrollSnapAlign: 'start' }}>
            <Text fontSize="10px" color="#888" textTransform="uppercase" letterSpacing=".1em">
              {roundName(i + 1, rounds)} &middot; Week {round[0]?.week}
            </Text>
            {round.map((g) => (
              <GameCard key={g.m} game={g} teams={teams} rankOf={rankOf} kind={kind} />
            ))}
          </VStack>
        ))}
      </Box>
    </Box>
  )
}

function GameCard({ game, teams, rankOf, kind }: { game: BracketGame; teams: Team[]; rankOf: Map<number, number>; kind: 'winners' | 'losers' }) {
  const label = game.p != null ? (kind === 'winners' ? PLACE_WINNERS : PLACE_LOSERS)[game.p] : null
  const isFinal = game.p === 1
  const accent = kind === 'winners' ? '#E8C547' : '#B07A4F'
  return (
    <Box bg="#121212" border="1px solid" borderColor={isFinal ? accent : '#262626'} rounded="lg" overflow="hidden">
      {(label || game.status !== 'final') && (
        <HStack justify="space-between" px={3} pt={2}>
          <Text fontSize="10px" fontWeight={700} color={isFinal ? accent : '#888'} textTransform="uppercase" letterSpacing=".08em">
            {label || ''}
          </Text>
          {game.status === 'live' && (
            <Text fontSize="10px" fontWeight={700} color="#4ADE80" textTransform="uppercase">
              Live
            </Text>
          )}
          {game.status === 'upcoming' && (
            <Text fontSize="10px" color="#777" textTransform="uppercase">
              To play
            </Text>
          )}
        </HStack>
      )}
      <Side id={game.t1} score={game.s1} game={game} teams={teams} rankOf={rankOf} kind={kind} />
      <Box borderTop="1px solid #222" />
      <Side id={game.t2} score={game.s2} game={game} teams={teams} rankOf={rankOf} kind={kind} />
    </Box>
  )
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
  const moves = game.advances != null && game.advances === id
  const out = game.eliminated != null && game.eliminated === id
  const champ = game.p === 1 && moves
  return (
    <HStack px={3} py={2.5} spacing={2.5} opacity={out ? 0.5 : 1}>
      <Text w="22px" fontSize="xs" color="#777" fontWeight={700}>
        {id != null ? `#${rankOf.get(id) ?? ''}` : ''}
      </Text>
      <VStack flex={1} minW={0} align="flex-start" spacing={0}>
        <Text color={team ? 'white' : '#666'} fontWeight={moves ? 800 : 500} fontSize="sm" noOfLines={1}>
          {team?.name ?? 'To be decided'}
        </Text>
        {team && (
          <Text fontSize="xs" color="#777" noOfLines={1}>
            {team.manager}
            {champ ? (kind === 'winners' ? ' · champion' : ' · Toilet Bowl champion') : ''}
          </Text>
        )}
      </VStack>
      <Text color={moves ? 'white' : '#aaa'} fontWeight={moves ? 800 : 500} fontSize="md" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {score != null ? score.toFixed(2) : '–'}
      </Text>
    </HStack>
  )
}
