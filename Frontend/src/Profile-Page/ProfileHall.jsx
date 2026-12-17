import PixelAvatar from '../components/PixelAvatar.jsx'
import './ProfileHall.css'

function Torch({ side }) {
  return (
    <span className={`profile-torch profile-torch--${side}`}>
      <span className="profile-torch-glow" />
      <span className="profile-torch-sconce" />
      <span className="profile-torch-flame" />
    </span>
  )
}

export function Alcove({ avatar, equipped }) {
  return (
    <div className="profile-alcove">
      <span className="profile-alcove-glow" />
      <span className="profile-alcove-flame profile-alcove-flame--left" />
      <span className="profile-alcove-flame profile-alcove-flame--right" />
      <span className="profile-alcove-avatar">
        <PixelAvatar avatar={avatar} equipped={equipped} size={96} />
      </span>
    </div>
  )
}

export function Shelves() {
  return (
    <div className="profile-shelves" aria-hidden="true">
      <span className="profile-shelf profile-shelf--a" />
      <span className="profile-shelf profile-shelf--b" />
    </div>
  )
}

export function Trophies() {
  return (
    <div className="profile-trophies" aria-hidden="true">
      <div className="profile-trophies-row">
        <span className="profile-trophy" />
        <span className="profile-trophy profile-trophy--window" />
        <span className="profile-trophy profile-trophy--green" />
      </div>
    </div>
  )
}

export default function ProfileHall({ children }) {
  return (
    <div className="profile-hall">
      <div className="profile-hall-wall" aria-hidden="true">
        <span className="profile-hall-web profile-hall-web--left" />
        <span className="profile-hall-web profile-hall-web--right" />
        <span className="profile-hall-flag profile-hall-flag--left" />
        <span className="profile-hall-flag profile-hall-flag--right" />
        <span className="profile-hall-vine profile-hall-vine--left" />
        <span className="profile-hall-vine profile-hall-vine--right" />
        <Torch side="left" />
        <Torch side="right" />
      </div>
      {children}
      <div className="profile-hall-floor" aria-hidden="true" />
    </div>
  )
}
