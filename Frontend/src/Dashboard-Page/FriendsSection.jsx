import ghostSprite from '../assets/game-modes/dungeon-ghost.svg'

// Placeholder for the social features on Mason's feature/social branch.
// Once it merges, render FriendsList and WeeklyXpLeaderboard here in place
// of the placeholder panel.
function FriendsSection() {
  return (
    <section className="dashboard-section" aria-labelledby="friends-heading">
      <h2 id="friends-heading" className="pixel-heading">
        Study with friends
      </h2>

      <div className="pixel-panel friends-placeholder">
        <img className="friends-placeholder-sprite pixel-art" src={ghostSprite} alt="" />
        <div>
          <p className="friends-placeholder-title">Your party is forming...</p>
          <p>Add friends, compare weekly XP and study together. Coming soon!</p>
        </div>
      </div>
    </section>
  )
}

export default FriendsSection
