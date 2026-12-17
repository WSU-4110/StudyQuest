import PixelAvatar from './PixelAvatar.jsx'
import { frameClass } from '../lib/profileFrames.js'

export default function FramePreview({ frame, avatar, equipped, style }) {
  return (
    <span className={`frame-preview ${frameClass(frame)}`}>
      <PixelAvatar avatar={avatar} equipped={equipped} size={48} style={style} />
    </span>
  )
}
