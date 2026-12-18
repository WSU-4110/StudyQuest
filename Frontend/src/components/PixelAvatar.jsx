import { useId } from 'react'
import { getLayerTones, normalizeAvatar, recolorSvg } from '../lib/avatarOptions.js'
import './AvatarAura.css'

const svgs = import.meta.glob('../assets/avatar/**/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const art = (path) => svgs[`../assets/avatar/${path}.svg`] ?? ''

// Head items that don't cover the top of the head. The full hair stays
// visible under these; every other head item uses the cropped hair in hair/under-hat/.
const KEEPS_FULL_HAIR = new Set([
  'head/headphones',
  'head/crown',
  'head/angel-halo',
  'head/demon-horns',
  'head/cat-ears',
  'head/frog',
  'head/emerald-shard',
])

const COVERS_HEAD = new Set(['face/dark-vigilante'])

const LONG_HAIR = new Set([
  'bob',
  'curtain-bangs',
  'layered',
  'long-side-part',
  'long-straight',
  'messy-long',
  'mullet',
  'pin',
  'shaggy',
  'shoulder-length',
  'straight',
  'swept',
  'wavy',
  'wolf-cut',
])

const COWL_HEM = 14

const belowCowl = (svg) =>
  svg.replace(/<rect [^>]*\by="(-?\d+)"[^>]*\/>/g, (rect, y) => (Number(y) >= COWL_HEM ? rect : ''))

const AURA_GLOW = {
  'aura/bat': {
    outer: { color: '#c0203a', opacity: 0.22, radius: 2 },
    inner: { color: '#14081c', opacity: 0.42, radius: 1 },
  },
  'aura/stink': {
    outer: { color: '#6fd04a', opacity: 0.16, radius: 2 },
    inner: { color: '#9be86a', opacity: 0.26, radius: 1 },
  },
  'aura/shadow': {
    outer: { color: '#7a3fd0', opacity: 0.24, radius: 2 },
    inner: { color: '#06030c', opacity: 0.45, radius: 1 },
  },
  'aura/flame': {
    outer: { color: '#ff4a1a', opacity: 0.22, radius: 2 },
    inner: { color: '#ffb347', opacity: 0.32, radius: 1 },
  },
  'aura/holy': {
    outer: { color: '#ffe27a', opacity: 0.2, radius: 2 },
    inner: { color: '#fff6d0', opacity: 0.32, radius: 1 },
  },
  'aura/lovestruck': {
    outer: { color: '#ff5c93', opacity: 0.18, radius: 2 },
    inner: { color: '#ffc1d8', opacity: 0.28, radius: 1 },
  },
  'aura/lightning': {
    outer: { color: '#ffc800', opacity: 0.28, radius: 2 },
    inner: { color: '#ffe600', opacity: 0.4, radius: 1 },
  },
  'aura/frost': {
    outer: { color: '#5cb8ff', opacity: 0.2, radius: 2 },
    inner: { color: '#d6f1ff', opacity: 0.3, radius: 1 },
  },
  'aura/scholar': {
    outer: { color: '#5c8dff', opacity: 0.18, radius: 2 },
    inner: { color: '#c9e4ff', opacity: 0.28, radius: 1 },
  },
}

function AuraGlow({ glow, children }) {
  const id = `aura-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <g data-layer="aura-glow">
      <filter
        id={id}
        filterUnits="userSpaceOnUse"
        x="-8"
        y="-8"
        width="48"
        height="48"
        colorInterpolationFilters="sRGB"
      >
        {['outer', 'inner'].flatMap((ring) => [
          <feMorphology key={`${ring}-shape`} in="SourceAlpha" operator="dilate" radius={glow[ring].radius} result={`${ring}-shape`} />,
          <feFlood key={`${ring}-fill`} floodColor={glow[ring].color} floodOpacity={glow[ring].opacity} result={`${ring}-fill`} />,
          <feComposite key={ring} in={`${ring}-fill`} in2={`${ring}-shape`} operator="in" result={ring} />,
        ])}
        <feMerge result="rings">
          <feMergeNode in="outer" />
          <feMergeNode in="inner" />
        </feMerge>
        <feGaussianBlur in="rings" stdDeviation="0.6" />
      </filter>
      <g className="aura-glow" filter={`url(#${id})`}>
        {children}
      </g>
    </g>
  )
}

// avatar:   users.avatar JSON (body, hair, colours); {} falls back to defaults
// equipped: { hat: 'head/crown', face: 'face/sunglasses', back: 'back/cape' }
// size:     use a multiple of 32 to keep the pixels sharp
// className: added after "avatar", e.g. for game animations
// label:    what screen readers hear; pass '' when the avatar is decorative
export default function PixelAvatar({
  avatar = {},
  equipped = {},
  size = 64,
  style,
  className = '',
  label = 'Player avatar',
}) {
  return (
    <svg
      className={className ? `avatar ${className}` : 'avatar'}
      viewBox="0 0 32 32"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': 'true', focusable: 'false' })}
      style={{ imageRendering: 'pixelated', ...style }}
    >
      <AvatarLayers avatar={avatar} equipped={equipped} />
    </svg>
  )
}

export function HatLayer({ hat }) {
  return <g data-layer="hat" dangerouslySetInnerHTML={{ __html: art(`cosmetics/${hat}`) }} />
}

export function AvatarLayers({ avatar = {}, equipped = {} }) {
  const { body, hair } = normalizeAvatar(avatar)
  const tones = getLayerTones(avatar)
  const coversHair = equipped.hat && !KEEPS_FULL_HAIR.has(equipped.hat)
  const cowled = COVERS_HEAD.has(equipped.face)
  const hairPath = coversHair || cowled ? `hair/under-hat/${hair}` : `hair/${hair}`
  const flowsBehind = cowled && body === 'female' && LONG_HAIR.has(hair)
  const showsHair = !cowled || (LONG_HAIR.has(hair) && !flowsBehind)

  // bottom first; the cape sits behind the body. Only body layers are recoloured.
  const worn = [
    ['back', equipped.back && `cosmetics/${equipped.back}`],
    ['hair-back', flowsBehind && 'hair/behind-cowl', tones.hair],
    ['skin', `${body}/skin`, tones.skin],
    ['pants', `${body}/pants`, tones.pants],
    ['shirt', `${body}/shirt`, tones.shirt],
    ['eyes', `${body}/eyes`, tones.eyes],
    ['hair', showsHair && hairPath, tones.hair],
    ['face', equipped.face && `cosmetics/${equipped.face}`],
    ['hat', equipped.hat && `cosmetics/${equipped.hat}`],
  ]
    .filter(([, path]) => path && art(path))
    .map(([name, path, layerTones]) => [
      name,
      recolorSvg(name === 'hair' && cowled ? belowCowl(art(path)) : art(path), layerTones),
    ])

  const aura = equipped.background
  const glow = AURA_GLOW[aura]
  const layers = [
    ['aura', aura && art(`cosmetics/${aura}`)],
    ...worn,
    ['aura-front', aura && art(`cosmetics/${aura}-front`)],
  ].filter(([, svg]) => svg)

  return (
    <>
      {glow && (
        <AuraGlow glow={glow}>
          {worn.map(([name, svg]) => (
            <g key={name} dangerouslySetInnerHTML={{ __html: svg }} />
          ))}
        </AuraGlow>
      )}
      {layers.map(([name, svg]) => (
        <g key={name} data-layer={name} dangerouslySetInnerHTML={{ __html: svg }} />
      ))}
    </>
  )
}
