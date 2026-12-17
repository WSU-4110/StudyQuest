import { useEffect, useRef } from 'react'
import { ARCH, CANDLES, CHAINS, TORCHES, VANISH } from './layout.js'
import './DungeonScene.css'

// Positions are in art pixels; the CSS scales them by --u.
const place = (x, y, more = {}) => ({ '--x': x, '--y': y, ...more })

// The spread-out numbers keep the sparks out of step, and negative delays
// start them mid-flight.
const EMBERS = TORCHES.flatMap((torch, t) =>
  Array.from({ length: 8 }, (_, i) => {
    const n = (i * 5 + t * 3) % 8
    return {
      key: `${t}-${i}`,
      x: torch.x - 1 + (n % 3),
      y: torch.y - 12,
      rise: 16 + ((n * 5) % 18),
      drift: ((n * 3) % 9) - 4,
      duration: 1.8 + ((n * 0.37) % 1.4),
      delay: -(i * 0.41 + t * 0.2),
      color: ['#ffd23f', '#ff9a32', '#ff6a2b'][n % 3],
    }
  }),
)

const MOTES = Array.from({ length: 7 }, (_, i) => ({
  key: i,
  x: ARCH.left + 10 + ((i * 23) % 52),
  y: 68 + ((i * 17) % 70),
  duration: 7 + (i % 4) * 1.6,
  delay: -i * 1.3,
}))

export default function DungeonScene() {
  const stageRef = useRef(null)

  // Pause the animations while the header is scrolled out of view.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage?.parentElement || typeof IntersectionObserver !== 'function') return undefined
    const observer = new IntersectionObserver(([entry]) => {
      stage.classList.toggle('is-paused', !entry.isIntersecting)
    })
    observer.observe(stage.parentElement)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="home-dungeon" ref={stageRef} aria-hidden="true" data-testid="home-dungeon-scene">
      <div className="home-dungeon-stage">
        <div className="home-dungeon-wall" />
        <div className="home-dungeon-layer home-dungeon-layer--back">
          <div className="home-dungeon-sprite home-dungeon-door-glow" style={place(VANISH.x - 36, VANISH.y - 62)} />
          {MOTES.map((mote) => (
            <span
              key={mote.key}
              className="home-dungeon-mote"
              style={place(mote.x, mote.y, { '--dur': `${mote.duration}s`, '--delay': `${mote.delay}s` })}
            />
          ))}
          {CANDLES.map((candle) => (
            <div key={`glow-${candle.x}`} className="home-dungeon-sprite home-dungeon-candle-glow" style={place(candle.x - 15, candle.y - 18)} />
          ))}
          {CANDLES.map((candle, i) => (
            <div
              key={`flame-${candle.x}`}
              className="home-dungeon-sprite home-dungeon-candle-flame"
              style={place(candle.x - 1, candle.y - 6, { '--delay': `${-i * 0.23}s` })}
            />
          ))}
        </div>

        <div className="home-dungeon-pillars" />
        <div className="home-dungeon-layer home-dungeon-layer--mid">
          {TORCHES.map((torch, i) => (
            <div
              key={`glow-${torch.x}`}
              className="home-dungeon-sprite home-dungeon-torch-glow"
              style={place(torch.x - 40, torch.y - 46, { '--delay': `${-i * 0.7}s` })}
            />
          ))}
          {TORCHES.map((torch, i) => (
            <div
              key={`flame-${torch.x}`}
              className="home-dungeon-sprite home-dungeon-torch-flame"
              style={place(torch.x - 4, torch.y - 14, { '--delay': `${-i * 0.29}s` })}
            />
          ))}
          {EMBERS.map((ember) => (
            <span
              key={ember.key}
              className="home-dungeon-ember"
              style={place(ember.x, ember.y, {
                '--rise': ember.rise,
                '--dx': ember.drift,
                '--dur': `${ember.duration}s`,
                '--delay': `${ember.delay}s`,
                '--c': ember.color,
              })}
            />
          ))}
        </div>

        <div className="home-dungeon-ceiling">
          {CHAINS.map((chain, i) => (
            <div
              key={chain.x}
              className={`home-dungeon-sprite home-dungeon-chain home-dungeon-chain--${chain.length}`}
              style={place(chain.x - 2, 0, { '--h': chain.length + 4, '--dur': `${3.1 + i * 0.9}s` })}
            />
          ))}
          <div className="home-dungeon-sprite home-dungeon-bat" />
        </div>
      </div>

      {/* Outside the stage so the mist spans the full width. */}
      <div className="home-dungeon-fogs">
        <div className="home-dungeon-fog home-dungeon-fog--back" />
        <div className="home-dungeon-fog home-dungeon-fog--front" />
      </div>

      {/* Pinned to the header's edges, not the stage, to frame it at any width. */}
      <div className="home-dungeon-edges">
        <div className="home-dungeon-edge home-dungeon-edge--left" />
        <div className="home-dungeon-edge home-dungeon-edge--right" />
        <div className="home-dungeon-beam" />
      </div>
    </div>
  )
}
