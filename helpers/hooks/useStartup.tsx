import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ladsLeagueId2026 } from '../../config/config'
import { addLeagueDetails, addRosters, selectCurrentLeagueId } from '../../redux/leagueDetailsSlice'
import { addState } from '../../redux/nflStateSlice'
import { addLastFetchedWeek, selectLastFetchedWeek } from '../../redux/statusSlice'
import { NFLState } from '../../types/NFLState'
import { getAllPreviousLeagueDetails } from '../api/getAllPreviousLeagueDetails'
import { getNFLState } from '../api/getNFLWeek'
import { getSeasonMatchups } from '../api/getSeasonMatchups'
import { getRosters, getUsers } from '../api/getUsers'
import { needsRefetch } from '../league/season'

const CURRENT_LEAGUE_ID = ladsLeagueId2026

function useStartup() {
  const dispatch = useDispatch()
  const lastFetchedWeek = useSelector(selectLastFetchedWeek)
  const savedLeagueId = useSelector(selectCurrentLeagueId)

  const [startupLoading, setStartupLoading] = useState(true)

  useEffect(() => {
    getNFLState().then((nflState: NFLState) => {
      dispatch(addState(nflState))

      const saved = { leagueId: savedLeagueId, lastFetchedWeek }
      if (needsRefetch(saved, { leagueId: CURRENT_LEAGUE_ID, completedWeek: nflState.week - 1 })) {
        Promise.all([
          getUsers(CURRENT_LEAGUE_ID),
          getRosters(CURRENT_LEAGUE_ID),
          getAllPreviousLeagueDetails(CURRENT_LEAGUE_ID),
          getSeasonMatchups(CURRENT_LEAGUE_ID),
        ]).then((res) => {
          const users = res[0]
          const rosters = res[1]
          const leagueDetails = res[2]
          const seasonMatchups = res[3]

          const mergedArray = rosters.map((roster: any) => {
            const user = users.find((user: any) => user.user_id === roster.owner_id)
            return { ...roster, display_name: user.display_name, team_name: user.metadata.team_name }
          })

          dispatch(addLeagueDetails(leagueDetails))
          dispatch(addRosters(mergedArray))
          localStorage.setItem('seasonMatchups', JSON.stringify(seasonMatchups))
          dispatch(addLastFetchedWeek(nflState.week - 1))

          setStartupLoading(false)
        })
      } else {
        setStartupLoading(false)
      }
    })
  }, [])

  return { startupLoading }
}

export default useStartup
