import FriendsList from '../Home-Page/FriendsList.jsx'
import WeeklyXpLeaderboard from '../Home-Page/WeeklyXpLeaderboard.jsx'

function FriendsSection() {
  return (
    <section className="dashboard-section dashboard-friends" aria-labelledby="friends-heading">
      <h2 id="friends-heading" className="pixel-heading">
        Study with friends
      </h2>

      <div className="dashboard-friends-grid">
        <FriendsList className="dashboard-friends-panel" />
        <WeeklyXpLeaderboard className="dashboard-friends-panel" />
      </div>
    </section>
  )
}

export default FriendsSection
