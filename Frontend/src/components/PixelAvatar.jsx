import { getLayerTones, normalizeAvatar, recolorSvg } from '../lib/avatarOptions.js'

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
])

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
  const hairPath = coversHair ? `hair/under-hat/${hair}` : `hair/${hair}`

  // bottom first; the cape sits behind the body. Only body layers are recoloured.
  const layers = [
    ['back', equipped.back && `cosmetics/${equipped.back}`],
    ['skin', `${body}/skin`, tones.skin],
    ['pants', `${body}/pants`, tones.pants],
    ['shirt', `${body}/shirt`, tones.shirt],
    ['eyes', `${body}/eyes`, tones.eyes],
    ['hair', hairPath, tones.hair],
    ['face', equipped.face && `cosmetics/${equipped.face}`],
    ['hat', equipped.hat && `cosmetics/${equipped.hat}`],
  ]

  return layers
    .filter(([, path]) => path && art(path))
    .map(([name, path, layerTones]) => (
      <g
        key={name}
        data-layer={name}
        dangerouslySetInnerHTML={{ __html: recolorSvg(art(path), layerTones) }}
      />
    ))
}
