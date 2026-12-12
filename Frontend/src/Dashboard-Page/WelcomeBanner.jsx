import scholarSprite from '../assets/game-modes/hero-scholar.svg'

function getMessage(nextSet, loading) {
  if (loading) return 'Checking your quest log...'
  if (nextSet) return `Ready to keep going with ${nextSet.title}?`
  return 'Create a study set to start your first quest.'
}

function WelcomeBanner({ name, nextSet, loading }) {
  return (
    <section className="dashboard-welcome" aria-label="Welcome">
      <img
        className="dashboard-welcome-sprite pixel-art"
        src={scholarSprite}
        alt=""
        width={80}
        height={80}
      />
      <div className="dashboard-bubble px-round px-round--drop">
        <h1 className="dashboard-welcome-title">Welcome back, {name}!</h1>
        <p>{getMessage(nextSet, loading)}</p>
      </div>
    </section>
  )
}

export default WelcomeBanner
