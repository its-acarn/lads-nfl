import { Fragment, useState } from 'react'
import { Box, HStack, Text, VStack } from '@chakra-ui/react'
import type { ComparisonRow, ComparisonSide, Finish, Mode } from '../../helpers/noKickers/types'

const rec = (s: ComparisonSide) => `${s.wins}-${s.losses}${s.ties ? `-${s.ties}` : ''}`
const pts = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

const FINISH_COLOUR: Record<Exclude<Finish, null>, string> = {
  Champion: '#E8C547',
  'Runner-up': '#C9CED6',
  Third: '#C9875A',
  Playoffs: '#52685C',
  'Toilet Bowl': '#8B5E3C',
}

export function FinishTag({ finish, faded }: { finish: Finish; faded?: boolean }) {
  if (!finish) return null
  return (
    <Box
      as="span"
      px={1.5}
      py={0.5}
      rounded="sm"
      fontSize="10px"
      fontWeight={700}
      textTransform="uppercase"
      letterSpacing=".04em"
      bg={faded ? 'transparent' : FINISH_COLOUR[finish]}
      color={faded ? FINISH_COLOUR[finish] : '#000'}
      border="1px solid"
      borderColor={FINISH_COLOUR[finish]}
      whiteSpace="nowrap"
    >
      {finish}
    </Box>
  )
}

function Movement({ delta }: { delta: number }) {
  if (delta === 0) return <Text fontSize="xs" color="#666" w="34px" textAlign="right">–</Text>
  const up = delta > 0
  return (
    <Text fontSize="xs" fontWeight={700} color={up ? '#4ADE80' : '#F87171'} w="34px" textAlign="right">
      {up ? '▲' : '▼'}
      {Math.abs(delta)}
    </Text>
  )
}

export function StandingsTable({
  rows,
  playoffTeams,
  sortBy,
}: {
  rows: ComparisonRow[]
  playoffTeams: number
  sortBy: Mode
}) {
  const [open, setOpen] = useState<number | null>(null)
  const sorted = [...rows].sort((a, b) => a[sortBy].rank - b[sortBy].rank)
  return (
    <VStack spacing={0} align="stretch" w="100%">
      <HStack px={3} py={2} fontSize="10px" color="#888" textTransform="uppercase" letterSpacing=".08em">
        <Text w="22px">#</Text>
        <Text flex={1}>Team</Text>
        <Text w="54px" textAlign="right">No K</Text>
        <Text w="54px" textAlign="right">Real</Text>
        <Text w="34px" textAlign="right" title="Places gained without kickers">+/-</Text>
      </HStack>
      {sorted.map((r, i) => {
        const side = r[sortBy]
        const isOpen = open === r.team.rosterId
        const delta = r.real.rank - r.noKickers.rank
        return (
          <Fragment key={r.team.rosterId}>
            {i === playoffTeams && (
              <HStack px={3} py={1}>
                <Box flex={1} borderTop="1px dashed #555" />
                <Text fontSize="10px" color="#777" textTransform="uppercase" letterSpacing=".08em">
                  Playoff line
                </Text>
                <Box flex={1} borderTop="1px dashed #555" />
              </HStack>
            )}
            <Box
              as="button"
              textAlign="left"
              w="100%"
              px={3}
              py={2.5}
              bg={isOpen ? '#161616' : 'transparent'}
              borderBottom="1px solid #1f1f1f"
              _active={{ bg: '#1a1a1a' }}
              onClick={() => setOpen(isOpen ? null : r.team.rosterId)}
              aria-expanded={isOpen}
            >
              <HStack align="center" spacing={2}>
                <Text w="22px" fontWeight={800} color="white" fontSize="md">
                  {side.rank}
                </Text>
                <VStack flex={1} minW={0} align="flex-start" spacing={0.5}>
                  <Text color="white" fontWeight={600} fontSize="sm" noOfLines={1} wordBreak="break-word">
                    {r.team.name}
                  </Text>
                  <HStack spacing={1.5} flexWrap="wrap">
                    <Text fontSize="xs" color="#888">
                      {r.team.manager}
                    </Text>
                    <FinishTag finish={r.noKickers.finish} />
                    {r.real.finish !== r.noKickers.finish && <FinishTag finish={r.real.finish} faded />}
                  </HStack>
                </VStack>
                <Text w="54px" textAlign="right" color="white" fontWeight={700} fontSize="sm">
                  {rec(r.noKickers)}
                </Text>
                <VStack w="54px" spacing={0} align="flex-end">
                  <Text color="#aaa" fontSize="sm">
                    {rec(r.real)}
                  </Text>
                  <Text color="#666" fontSize="10px">
                    #{r.real.rank}
                  </Text>
                </VStack>
                <Movement delta={delta} />
              </HStack>
              {isOpen && (
                <HStack mt={2.5} pl="30px" spacing={4} flexWrap="wrap" fontSize="xs">
                  <Stat label="Points, no K" value={pts(r.noKickers.pointsFor)} />
                  <Stat label="Points, real" value={pts(r.real.pointsFor)} />
                  <Stat label="Kicker points" value={pts(r.kickerPoints)} />
                  <Stat label="Real finish" value={r.real.finish || '—'} />
                </HStack>
              )}
            </Box>
          </Fragment>
        )
      })}
    </VStack>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <VStack spacing={0} align="flex-start">
      <Text fontSize="10px" color="#777" textTransform="uppercase" letterSpacing=".06em">
        {label}
      </Text>
      <Text color="white" fontWeight={600}>
        {value}
      </Text>
    </VStack>
  )
}
