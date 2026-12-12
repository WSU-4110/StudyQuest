import { avatarCssVars, normalizeAvatar } from '../lib/avatarSwatches.js'
import './PixelAvatar.css'

const svgs = import.meta.glob('../assets/avatar/**/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const art = (path) => svgs[`../assets/avatar/${path}.svg`] ?? ''

// avatar:   users.avatar JSON; missing or unknown values fall back to defaults
// equipped: { hat: 'head/crown', face: 'face/sunglasses', back: 'back/cape' }
// size:     use a multiple of 32 to keep the pixels sharp
export default function PixelAvatar({ avatar, equipped = {}, size = 64, style }) {
  const look = normalizeAvatar(avatar)
  const { body, hair } = look
  const hairPath = equipped.hat ? `hair/under-hat/${hair}` : `hair/${hair}`

  // bottom first; the cape sits behind the body
  const layers = [
    ['back', equipped.back && `cosmetics/${equipped.back}`],
    ['skin', `${body}/skin`],
    ['pants', `${body}/pants`],
    ['shirt', `${body}/shirt`],
    ['eyes', `${body}/eyes`],
    ['hair', hairPath],
    ['face', equipped.face && `cosmetics/${equipped.face}`],
    ['hat', equipped.hat && `cosmetics/${equipped.hat}`],
  ]

  return (
    <svg
      className="avatar"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Player avatar"
      style={{ imageRendering: 'pixelated', ...avatarCssVars(look), ...style }}
    >
      {layers
        .filter(([, path]) => path && art(path))
        .map(([name, path]) => (
          <g key={name} data-layer={name} dangerouslySetInnerHTML={{ __html: art(path) }} />
        ))}
    </svg>
  )
}