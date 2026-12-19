import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PixelAvatar from '../../components/PixelAvatar.jsx'
import TitledName from '../../components/TitledName.jsx'
import { TEAM } from './team.js'
import './TeamHall.css'

export const TEAM_HALL_ID = 'meet-the-party'

function Nameplate({ id, name }) {
  const plateRef = useRef(null)
  const textRef = useRef(null)
  const [fit, setFit] = useState(1)

  useLayoutEffect(() => {
    const plate = plateRef.current
    const text = textRef.current
    if (!plate || !text || typeof ResizeObserver === 'undefined') return undefined

    function measure() {
      const style = getComputedStyle(plate)
      const room = plate.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const width = text.offsetWidth
      if (room <= 0 || width <= 0) return
      setFit((current) => Math.min(1, (current * room) / width))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(plate)
    observer.observe(text)
    return () => observer.disconnect()
  }, [name])

  return (
    <div className="team-hall-nameplate" ref={plateRef}>
      <h3 className="team-hall-name" id={id}>
        <span className="team-hall-name-text" ref={textRef} style={{ '--fit': fit }}>
          <TitledName name={name} title="Founder" />
        </span>
      </h3>
    </div>
  )
}

const WALL_DECOR = [
  { id: 'flag-left', kind: 'flag', x: -95, y: 2 },
  { id: 'flag-right', kind: 'flag', x: 73, y: 2 },
  { id: 'trophy-left', kind: 'trophy-blue', x: -143, y: 24 },
  { id: 'trophy-right', kind: 'trophy-green', x: 113, y: 24 },
  { id: 'web-left', kind: 'web', x: -262, y: 0 },
  { id: 'web-right', kind: 'web', x: 230, y: 0, flip: true },
  { id: 'vine-a', kind: 'vine', x: -172, y: 0 },
  { id: 'vine-b', kind: 'vine-short', x: 156, y: 0, flip: true },
  { id: 'vine-c', kind: 'vine-short', x: 58, y: 0 },
  { id: 'vine-d', kind: 'vine', x: 286, y: 0, flip: true },
  { id: 'crack-a', kind: 'crack', x: 98, y: 40 },
  { id: 'crack-b', kind: 'crack', x: -210, low: 46, flip: true },
  { id: 'crack-c', kind: 'crack', x: 236, low: 130 },
  { id: 'crack-d', kind: 'crack', x: -66, y: 64 },
  { id: 'moss-a', kind: 'moss', x: -204, y: 34 },
  { id: 'moss-b', kind: 'moss', x: 188, low: 104 },
  { id: 'moss-c', kind: 'moss', x: -262, low: 160, flip: true },
  { id: 'hole-a', kind: 'hole', x: 26, y: 66 },
  { id: 'hole-b', kind: 'hole', x: -198, low: 150 },
  { id: 'hole-c', kind: 'hole', x: 214, low: 62 },
]

const EMBERS = [
  { id: 'torch-1', x: -193, y: 58, delay: '0s', torch: true },
  { id: 'torch-2', x: -189, y: 62, delay: '-4.6s', torch: true },
  { id: 'torch-3', x: 190, y: 60, delay: '-2.3s', torch: true },
  { id: 'torch-4', x: 194, y: 64, delay: '-6.8s', torch: true },
  { id: 'floor-1', x: -150, low: 16, delay: '-1.4s' },
  { id: 'floor-2', x: -62, low: 22, delay: '-5.2s' },
  { id: 'floor-3', x: 8, low: 18, delay: '-3.3s' },
  { id: 'floor-4', x: 92, low: 24, delay: '-7.7s' },
  { id: 'floor-5', x: 158, low: 14, delay: '-0.6s' },
  { id: 'floor-6', x: -228, low: 20, delay: '-6.1s' },
  { id: 'floor-7', x: 240, low: 26, delay: '-2.9s' },
]

function placeStyle({ x, y, low }) {
  return low === undefined ? { '--dx': x, '--dy': y } : { '--dx': x, '--db': low }
}

function WallDecor() {
  return (
    <div className="team-hall-wall" aria-hidden="true">
      {WALL_DECOR.map((item) => (
        <span
          key={item.id}
          className={[
            'team-hall-deco',
            `team-hall-deco--${item.kind}`,
            item.low !== undefined && 'team-hall-deco--low',
            item.flip && 'team-hall-deco--flip',
          ]
            .filter(Boolean)
            .join(' ')}
          style={placeStyle(item)}
        />
      ))}
      {EMBERS.map((ember) => (
        <span
          key={ember.id}
          className={[
            'team-hall-ember',
            ember.low !== undefined && 'team-hall-deco--low',
            ember.torch && 'team-hall-ember--torch',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{ ...placeStyle(ember), '--delay': ember.delay }}
        />
      ))}
    </div>
  )
}

function Torch({ side }) {
  return (
    <div className={`team-hall-torch team-hall-torch--${side}`} aria-hidden="true">
      <span className="team-hall-sprite team-hall-torch-glow" />
      <span className="team-hall-sprite team-hall-sconce" />
      <span className="team-hall-sprite team-hall-torch-flame" />
    </div>
  )
}

function AvatarLink({ member, children }) {
  if (!member.username) return children
  return (
    <Link
      className="team-hall-avatar-link"
      to={`/u/${encodeURIComponent(member.username)}`}
      aria-label={`View ${member.name}'s profile`}
    >
      {children}
    </Link>
  )
}

export default function TeamHall({ team = TEAM }) {
  return (
    <section
      id={TEAM_HALL_ID}
      className="team-hall"
      aria-labelledby="team-hall-heading"
      tabIndex={-1}
    >
      <WallDecor />

      <div className="team-hall-inner">
        <Torch side="left" />
        <Torch side="right" />

        <div className="team-hall-sign">
          <span className="team-hall-chain team-hall-chain--left" aria-hidden="true" />
          <span className="team-hall-chain team-hall-chain--right" aria-hidden="true" />
          <header className="team-hall-banner">
            <h2 id="team-hall-heading">Meet the Party</h2>
            <p>The team who built StudyQuest</p>
          </header>
        </div>

        <div className="team-hall-window" aria-hidden="true">
          <span className="team-hall-window-glow" />
          <span className="team-hall-window-art" />
        </div>

        <ul className="team-hall-heroes">
          {team.map((member, index) => (
            <li key={member.id} className="team-hall-hero" style={{ '--i': index }}>
              <Nameplate id={`team-hall-name-${member.id}`} name={member.name} />
              <AvatarLink member={member}>
                <div className="team-hall-alcove" aria-hidden="true">
                  <span className="team-hall-sprite team-hall-wall-glow" />
                  <span className="team-hall-sprite team-hall-alcove-art" />
                  <span className="team-hall-sprite team-hall-candle-glow" />
                  <span className="team-hall-sprite team-hall-candle-flame team-hall-candle-flame--left" />
                  <span className="team-hall-sprite team-hall-candle-flame team-hall-candle-flame--right" />
                  <span className="team-hall-sprite team-hall-avatar">
                    <PixelAvatar
                      avatar={member.avatar ?? {}}
                      equipped={member.equipped ?? {}}
                      size={96}
                      label=""
                    />
                  </span>
                  <span className="team-hall-sprite team-hall-niche-light" />
                </div>
              </AvatarLink>
              <div className="team-hall-plaque">
                <p className="team-hall-role">{member.role}</p>
                {member.workedOn?.length > 0 && (
                  <>
                    <p className="team-hall-work-label" id={`team-hall-work-${member.id}`}>
                      Worked on
                    </p>
                    <ul
                      className="team-hall-work"
                      aria-labelledby={`team-hall-name-${member.id} team-hall-work-${member.id}`}
                    >
                      {member.workedOn.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="team-hall-floor" aria-hidden="true">
        <span className="team-hall-mist team-hall-mist--back" />
        <span className="team-hall-spikes" />
        <span className="team-hall-mist team-hall-mist--front" />
      </div>
    </section>
  )
}
