import flashcardsIcon from '../../assets/practice/flashcards.svg'
import swordsIcon from '../../assets/progress/games-played.svg'
import levelIcon from '../../assets/progress/level.svg'
import trophyIcon from '../../assets/bounty-board/trophy.svg'
import './BountyBoard.css'

const STEPS = [
  { title: 'Make a set', text: 'Write your own cards or upload your notes.', icon: flashcardsIcon, rank: 'I' },
  { title: 'Play it', text: 'Speed Round, Survival, Boss Battle and Match Up.', icon: swordsIcon, rank: 'II' },
  { title: 'Level up', text: 'Earn XP and coins, then spend coins on gear.', icon: levelIcon, rank: 'III' },
  { title: 'Team up', text: 'Add friends and race them on the weekly XP board.', icon: trophyIcon, rank: 'IV' },
]

const FLAMES = [
  { x: 5, y: 3 },
  { x: 19, y: -4 },
  { x: 33, y: 3 },
]

function Candelabra({ side }) {
  return (
    <div className={`bounty-candelabra bounty-candelabra--${side}`} aria-hidden="true">
      <span className="bounty-sprite bounty-candle-light" />
      <span className="bounty-sprite bounty-candelabra-art" />
      {FLAMES.map((flame, index) => (
        <span
          key={flame.x}
          className="bounty-sprite bounty-flame"
          style={{ '--x': flame.x, '--y': flame.y, '--i': index }}
        />
      ))}
    </div>
  )
}

export default function BountyBoard() {
  return (
    <section className="bounty" aria-labelledby="bounty-heading">
      <Candelabra side="left" />
      <Candelabra side="right" />
      <span className="bounty-chain bounty-chain--left" aria-hidden="true" />
      <span className="bounty-chain bounty-chain--right" aria-hidden="true" />

      <div className="bounty-inner">
        <span className="bounty-glow" aria-hidden="true" />
        <div className="bounty-board">
          <div className="bounty-sign">
            <h2 id="bounty-heading">What is StudyQuest?</h2>
            <p className="bounty-tagline">Turn your notes into games.</p>
          </div>

          <ol className="bounty-notes">
            {STEPS.map((step) => (
              <li key={step.title} className="bounty-note">
                <span className="bounty-note-rank" aria-hidden="true">
                  Quest {step.rank}
                </span>
                <span className="bounty-note-portrait" aria-hidden="true">
                  <img src={step.icon} alt="" />
                </span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="bounty-floor" aria-hidden="true" />
    </section>
  )
}
