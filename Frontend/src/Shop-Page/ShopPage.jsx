import { Link } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import FramePreview from '../components/FramePreview.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import TitlePreview from '../components/TitlePreview.jsx'
import { getFrameByAsset } from '../lib/profileFrames.js'
import { cosmeticTitle } from '../lib/titleCosmetics.js'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { getPlayerRewards } from '../services/rewards.js'
import {
  equipItem,
  getUserId,
  loadEquipped,
  loadOwnedIds,
  loadShopItems,
  purchaseItem,
  unequipSlot,
} from '../services/shop.js'
import coinIcon from '../assets/game-modes/coin.svg'
import './ShopPage.css'

const NOTHING_WORN = {}

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'hat', label: 'Hats' },
  { key: 'face', label: 'Face' },
  { key: 'back', label: 'Back' },
  { key: 'background', label: 'Auras' },
  { key: 'frame', label: 'Frames' },
  { key: 'title', label: 'Titles' },
]

function Lantern({ side }) {
  return (
    <span className={`shop-lantern shop-lantern--${side}`}>
      <span className="shop-lantern-light" />
    </span>
  )
}

export default function ShopPage() {
  const { session } = useAuth()
  const { avatar, ready } = useMyAvatar()
  const authId = session?.user?.id ?? null
  
  

  const [items, setItems] = useState([])
  const [owned, setOwned] = useState(new Set())
  const [equippedRows, setEquippedRows] = useState([])
  const [wallet, setWallet] = useState({ level: 1, currency: 0 })
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [category, setCategory] = useState('all')

  const refresh = useCallback(async () => {
    const userId = await getUserId(authId)
    const [shopItems, ownedIds, rows, rewards] = await Promise.all([
      loadShopItems(),
      loadOwnedIds(userId),
      loadEquipped(userId),
      getPlayerRewards(),
    ])
    setItems(shopItems.filter((item) => item.price > 0))
    setOwned(ownedIds)
    setEquippedRows(rows)
    setWallet({ level: rewards?.level ?? 1, currency: rewards?.currency ?? 0 })
  }, [authId])

  useEffect(() => {
    if (!authId) return
    refresh().catch((error) => setMessage(error.message))
  }, [authId, refresh])

  const equippedIds = new Set(equippedRows.map((row) => row.item_id))
  const categories = CATEGORIES.filter(
    ({ key }) => key === 'all' || items.some((item) => item.slot === key),
  )
  const shown = category === 'all' ? items : items.filter((item) => item.slot === category)

  async function run(action, success) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      await refresh()
      if (success) setMessage(success)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  return (
    <section className="shop-page">
      <header className="shop-hero px-round px-round--drop">
        <div className="shop-room" aria-hidden="true">
          <span className="shop-shelf shop-shelf--top" />
          <span className="shop-shelf shop-shelf--bottom" />
          <span className="shop-window" />
          <span className="shop-hanging-lantern">
            <span className="shop-hanging-glow" />
          </span>
          <span className="shop-pip" />
          <span className="shop-counter" />
          <span className="shop-counter-item shop-counter-item--scale" />
          <span className="shop-counter-item shop-counter-item--ledger" />
          <span className="shop-counter-item shop-counter-item--candle">
            <span className="shop-candle-glow" />
            <span className="shop-candle-flame" />
          </span>
          <span className="shop-counter-item shop-counter-item--crystal" />
          <span className="shop-cat">
            <span className="shop-cat-z" />
            <span className="shop-cat-z shop-cat-z--late" />
          </span>
        </div>

        <div className="shop-board">
          <h1 className="shop-title">Pip&apos;s Traveling Shop</h1>
          <p className="shop-greeting">
            Welcome, traveler! Trade your coins for something shiny.
          </p>

          <div className="shop-bubble-actions">
            <p className="shop-wallet px-round">
              <img className="pixel-art" src={coinIcon} alt="" width="22" height="22" />
              <span>{wallet.currency}</span>
              <span className="sr-only"> coins</span>
              <span className="shop-wallet-level">LV {wallet.level}</span>
            </p>
            <Link className="pixel-btn pixel-btn--ghost" to="/profile?tab=inventory">
              Inventory
            </Link>
          </div>
        </div>
      </header>

      <p className="shop-message" role="status">
        {message}
      </p>

      <div className="shop-stall">
        <div className="shop-awning" aria-hidden="true">
          <Lantern side="left" />
          <Lantern side="right" />
        </div>

        {categories.length > 2 && (
          <div className="shop-filters" role="group" aria-label="Filter cosmetics">
            {categories.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className="pixel-btn pixel-btn--ghost shop-filter"
                aria-pressed={category === key}
                onClick={() => setCategory(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <ul className="shop-grid">
          {shown.map((item) => {
            const locked = wallet.level < item.required_level
            const isOwned = owned.has(item.id)
            const isEquipped = equippedIds.has(item.id)
            const preview = item.asset ? { [item.slot]: item.asset } : NOTHING_WORN

            return (
              <li
                key={item.id}
                className={`shop-card rarity-${item.rarity}${locked ? ' is-locked' : ''}${isEquipped ? ' is-equipped' : ''}`}
              >
                <span className="shop-card-gem" aria-hidden="true" />
                {locked && <span className="shop-card-lock" aria-hidden="true" />}
                <div className="shop-card-display">
                  {item.slot === 'title' ? (
                    <TitlePreview title={cosmeticTitle(item.asset) ?? item.name} />
                  ) : item.slot === 'frame' ? (
                    <FramePreview
                      frame={getFrameByAsset(item.asset)}
                      avatar={avatar}
                      equipped={NOTHING_WORN}
                      style={ready ? undefined : HIDDEN}
                    />
                  ) : (
                    <PixelAvatar
                      avatar={avatar}
                      equipped={preview}
                      size={96}
                      style={ready ? undefined : HIDDEN}
                    />
                  )}
                </div>
                <h2>{item.name}</h2>
                <p className="shop-rarity">{item.rarity}</p>
                {isEquipped && <p className="shop-card-tag">Equipped</p>}

                {isOwned ? (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--ghost"
                    disabled={busy}
                    onClick={() =>
                      run(() => (isEquipped ? unequipSlot(item.slot) : equipItem(item.id)))
                    }
                  >
                    {isEquipped ? 'Unequip' : 'Equip'}
                  </button>
                ) : locked ? (
                  <button type="button" className="pixel-btn pixel-btn--ghost" disabled>
                    Requires Lv {item.required_level}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--gold"
                    disabled={busy || wallet.currency < item.price}
                    onClick={() => setPending(item)}
                  >
                    {item.price} coins
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      {pending && (
        <div className="shop-modal-backdrop">
          <div
            className="shop-modal px-round"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-confirm"
          >
            <h2 id="shop-confirm">Buy {pending.name}?</h2>
            <p>
              {pending.price} coins. You will have {wallet.currency - pending.price} left.
            </p>
            <button
              type="button"
              className="pixel-btn pixel-btn--gold"
              disabled={busy}
              onClick={() => run(() => purchaseItem(pending.id), `${pending.name} purchased!`)}
            >
              Buy
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn--ghost"
              onClick={() => setPending(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}