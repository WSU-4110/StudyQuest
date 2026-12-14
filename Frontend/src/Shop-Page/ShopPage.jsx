import { Link } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { getPlayerRewards } from '../services/rewards.js'
import {
  equipItem,
  getUserId,
  loadEquipped,
  loadOwnedIds,
  loadShopItems,
  purchaseItem,
  toAssetMap,
  unequipSlot,
} from '../services/shop.js'
import coinIcon from '../assets/game-modes/coin.svg'
import wagonArt from '../assets/shop/shop-wagon.svg'
import './ShopPage.css'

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

  const refresh = useCallback(async () => {
    const userId = await getUserId(authId)
    const [shopItems, ownedIds, rows, rewards] = await Promise.all([
      loadShopItems(),
      loadOwnedIds(userId),
      loadEquipped(userId),
      getPlayerRewards(),
    ])
    setItems(shopItems)
    setOwned(ownedIds)
    setEquippedRows(rows)
    setWallet({ level: rewards?.level ?? 1, currency: rewards?.currency ?? 0 })
  }, [authId])

  useEffect(() => {
    if (!authId) return
    refresh().catch((error) => setMessage(error.message))
  }, [authId, refresh])

  const equippedIds = new Set(equippedRows.map((row) => row.item_id))
  const equippedAssets = toAssetMap(equippedRows)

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
      {/* Pip's wagon parked on a forest road at dusk, with Pip talking. */}
      <header className="shop-hero px-round px-round--drop">
        <div className="shop-scene" aria-hidden="true">
          <span className="shop-smoke">
            <span />
            <span />
            <span />
          </span>
          <img className="shop-wagon pixel-art" src={wagonArt} alt="" />
          <span className="shop-lantern-glow" />
        </div>

        {/* Holds the bubble's tail (see ShopPage.css). */}
        <div className="shop-bubble-wrap">
          <div className="shop-bubble px-round">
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
        </div>
      </header>

      <p className="shop-message" role="status">
        {message}
      </p>

      <ul className="shop-grid">
        {items.map((item) => {
          const locked = wallet.level < item.required_level
          const isOwned = owned.has(item.id)
          const isEquipped = equippedIds.has(item.id)
          const preview = item.asset
            ? { ...equippedAssets, [item.slot]: item.asset }
            : equippedAssets

          return (
            <li
              key={item.id}
              className={`shop-card px-round rarity-${item.rarity}${locked ? ' is-locked' : ''}`}
            >
              <PixelAvatar
                avatar={avatar}
                equipped={preview}
                size={96}
                style={ready ? undefined : HIDDEN}
              />
              <h2>{item.name}</h2>
              <p className="shop-rarity">{item.rarity}</p>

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