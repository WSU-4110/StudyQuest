import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import { useStudySets } from '../Study-Set-Page/StudySetContext.jsx'
import { supabase } from '../lib/supabaseClient.js'
import { getPlayerRewards } from '../services/rewards.js'
import { playSound } from '../lib/sound.js'
import {
  buildRecentSets,
  countDayStreak,
  getDisplayName,
  summarizeAttempts,
} from './dashboard.js'
import WelcomeBanner from './WelcomeBanner.jsx'
import PlayerCard from './PlayerCard.jsx'
import DiscoverSearch from './DiscoverSearch.jsx'
import JumpBackIn from './JumpBackIn.jsx'
import RecentSets from './RecentSets.jsx'
import ProgressTiles from './ProgressTiles.jsx'
import FriendsSection from './FriendsSection.jsx'
import './Dashboard.css'

const JUMP_BACK_COUNT = 3
const RECENT_COUNT = 6
const ATTEMPT_LIMIT = 1000

const EMPTY_DATA = { userId: null, attempts: [], rewards: null, username: '' }

// Game history, XP/coins and username for the signed-in user. The data is
// stored with the user it belongs to, so it counts as loaded only once it
// matches the current user.
function useDashboardData(userId) {
  const [data, setData] = useState(EMPTY_DATA)
  const canLoad = Boolean(userId && supabase)

  useEffect(() => {
    if (!canLoad) return

    let active = true

    async function load() {
      const [attemptsResult, rewardsResult, profileResult] =
        await Promise.allSettled([
          supabase
            .from('game_attempts')
            .select('study_set_id, study_set_title, correct, total, completed_at')
            .order('completed_at', { ascending: false })
            .limit(ATTEMPT_LIMIT),
          getPlayerRewards(),
          supabase
            .from('users')
            .select('username')
            .eq('auth_user_id', userId)
            .maybeSingle(),
        ])

      if (!active) return

      const attempts =
        attemptsResult.status === 'fulfilled' && !attemptsResult.value.error
          ? attemptsResult.value.data ?? []
          : []
      if (attemptsResult.status === 'rejected' || attemptsResult.value?.error) {
        console.error(
          'Failed to load game history:',
          attemptsResult.reason ?? attemptsResult.value.error,
        )
      }

      const rewards =
        rewardsResult.status === 'fulfilled' ? rewardsResult.value : null
      if (rewardsResult.status === 'rejected') {
        console.error('Failed to load rewards:', rewardsResult.reason)
      }

      const username =
        profileResult.status === 'fulfilled'
          ? profileResult.value.data?.username ?? ''
          : ''

      setData({ userId, attempts, rewards, username })
    }

    load()

    return () => {
      active = false
    }
  }, [userId, canLoad])

  if (!canLoad) return { ...EMPTY_DATA, loaded: true }
  if (data.userId !== userId) return { ...EMPTY_DATA, loaded: false }
  return { ...data, loaded: true }
}

function DashboardSkeleton() {
  return (
    <div className="dashboard-section" aria-hidden="true">
      <div className="dashboard-skeleton dashboard-skeleton--heading" />
      <div className="dashboard-skeleton dashboard-skeleton--card px-clip" />
    </div>
  )
}

function EmptyQuest() {
  return (
    <section className="pixel-panel dashboard-empty" aria-labelledby="empty-quest-heading">
      <h2 id="empty-quest-heading" className="pixel-heading">
        Your adventure begins here
      </h2>
      <p>
        Create your first study set to unlock games, practice quizzes and XP.
      </p>
      <Link
        className="pixel-btn pixel-btn--gold"
        to="/create"
        data-sound="continue-quest"
      >
        Create a study set
      </Link>
    </section>
  )
}

function DashboardPage() {
  const { session } = useAuth()
  const { studySets, loading: setsLoading, error: setsError } = useStudySets()
  const { attempts, rewards, username, loaded } = useDashboardData(
    session?.user?.id,
  )

  const recent = useMemo(
    () => buildRecentSets(attempts, studySets, RECENT_COUNT),
    [attempts, studySets],
  )
  const summary = useMemo(() => summarizeAttempts(attempts), [attempts])
  const dayStreak = useMemo(() => countDayStreak(attempts), [attempts])

  useEffect(() => {
    if (setsError) playSound('error')
  }, [setsError])

  const isLoading = setsLoading || !loaded
  const hasSets = studySets.length > 0

  return (
    <div className="dashboard">
      <DiscoverSearch />

      {/* Welcome and Jump back in share a column; the player card sits beside them. */}
      <div className="dashboard-top">
        <WelcomeBanner
          name={username || getDisplayName(session)}
          nextSet={recent[0]?.set ?? null}
          loading={isLoading}
        />
        <PlayerCard
          userId={session?.user?.id}
          name={username || getDisplayName(session)}
          rewards={rewards}
          dayStreak={dayStreak}
          loading={!loaded}
        />
        <div className="dashboard-top-main">
          {setsError && (
            <p className="dashboard-alert px-round" role="alert">
              Couldn't load your study sets: {setsError}
            </p>
          )}

          {isLoading ? (
            <DashboardSkeleton />
          ) : hasSets ? (
            <JumpBackIn items={recent.slice(0, JUMP_BACK_COUNT)} />
          ) : (
            <EmptyQuest />
          )}
        </div>
      </div>

      {!isLoading && hasSets && <RecentSets items={recent} />}

      <ProgressTiles rewards={rewards} summary={summary} loading={!loaded} />

      <FriendsSection />
    </div>
  )
}

export default DashboardPage
