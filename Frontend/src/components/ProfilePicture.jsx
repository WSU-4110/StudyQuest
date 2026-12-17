import { useId } from 'react'
import { avatarBackground, isAvatarSet, risesAboveHead } from '../lib/avatarOptions.js'
import { AvatarLayers, HatLayer } from './PixelAvatar.jsx'
import './ProfilePicture.css'

const GRID = 24
const LEFT = 4
const TOP = -3
const RADIUS = GRID / 2
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

export const HEAD_VIEW_BOX = `${LEFT} ${TOP} ${GRID} ${GRID}`

const fromCenter = (x, y) => [x + 0.5 - RADIUS, y + 0.5 - RADIUS]

const inDisc = (x, y) => {
  const [dx, dy] = fromCenter(x, y)
  return dx * dx + dy * dy <= RADIUS * RADIUS
}

const onRing = (x, y) => inDisc(x, y) && SIDES.some(([sx, sy]) => !inDisc(x + sx, y + sy))

const insideRing = (x, y) =>
  inDisc(x, y) && !onRing(x, y) && SIDES.some(([sx, sy]) => onRing(x + sx, y + sy))

const towardTopLeft = (x, y) => {
  const [dx, dy] = fromCenter(x, y)
  return -(dx + dy) / (Math.hypot(dx, dy) * Math.SQRT2)
}

function runsOf(test) {
  const runs = []
  for (let y = 0; y < GRID; y += 1) {
    let start = -1
    for (let x = 0; x <= GRID; x += 1) {
      if (x < GRID && test(x, y)) {
        if (start < 0) start = x
      } else if (start >= 0) {
        runs.push({ x: start, y, width: x - start })
        start = -1
      }
    }
  }
  return runs
}

const DISC = runsOf(inDisc)
const RING = runsOf(onRing)
const LIGHT = runsOf((x, y) => insideRing(x, y) && towardTopLeft(x, y) > 0.5)
const SHADE = runsOf((x, y) => insideRing(x, y) && towardTopLeft(x, y) < -0.5)

const cells = (runs) =>
  runs.map(({ x, y, width }) => (
    <rect key={`${x},${y}`} x={LEFT + x} y={TOP + y} width={width} height={1} />
  ))

export default function ProfilePicture({
  avatar,
  equipped,
  name = '',
  size = 48,
  className = '',
}) {
  const clipId = `pfp-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const background = avatarBackground(avatar)
  const showAvatar = isAvatarSet(avatar)
  const popsOut = showAvatar && risesAboveHead(equipped?.hat)
  const worn = popsOut ? { ...equipped, hat: undefined } : equipped
  const classes = ['profile-picture', className].filter(Boolean).join(' ')

  return (
    <span
      className={classes}
      style={{ '--pfp-cell': `${size / GRID}px`, width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox={HEAD_VIEW_BOX}
        width={size}
        height={size}
        shapeRendering="crispEdges"
        focusable="false"
        style={{ imageRendering: 'pixelated' }}
      >
        <defs>
          <clipPath id={clipId}>{cells(DISC)}</clipPath>
        </defs>
        <g className="profile-picture-disc" fill={background}>
          {cells(DISC)}
        </g>
        <g className="profile-picture-light">{cells(LIGHT)}</g>
        <g className="profile-picture-shade">{cells(SHADE)}</g>
        {showAvatar && (
          <g clipPath={`url(#${clipId})`}>
            <AvatarLayers avatar={avatar} equipped={worn} />
          </g>
        )}
        <g className="profile-picture-ring">{cells(RING)}</g>
        {popsOut && <HatLayer hat={equipped.hat} />}
      </svg>
      {!showAvatar && (
        <span className="profile-picture-initial">{name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  )
}
