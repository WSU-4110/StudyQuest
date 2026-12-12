import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import useMyAvatar from '../lib/useMyAvatar.js'
import {
  equipItem,
  getUserId,
  loadEquipped,
  loadInventory,
  toAssetMap,
  unequipSlot,
} from '../services/shop.js'
import './InventoryPage.css'

const SLOT_LABELS = {
  hat: 'Hats',
  face: 'Face',
  back: 'Capes',
  armor: 'Armor',
  weapon: 'Weapons',
  background: 'Backgrounds',
  frame: 'Frames',
  title: 'Titles',
}

export default function InventoryPage() {
  const { session } = useAuth()
  const authId = session?.user?.id ?? null
  const { avatar } = useMyAvatar()

  const [inventory, setInventory] = useState([])
  const [equippedRows, setEquippedRows] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const refresh = useCallback(async () => {
    const userId = await getUserId(authId)
    const [items, rows] = await Promise.all([loadInventory(userId), loadEquipped(userId)])
    setInventory(items)
    setEquippedRows(rows)
    setLoaded(true)
  }, [authId])

  useEffect(() => {
    if (!authId) return
    refresh().catch((error) => setMessage(error.message))
  }, [authId, refresh])

  const equippedIds = new Set(equippedRows.map((row) => row.item_id))
  const equippedAssets = toAssetMap(equippedRows)

  // group owned items by slot
  const bySlot = {}
  for (const row of inventory) {
    const item = row.shop_items
    if (!item) continue
    if (!bySlot[item.slot]) bySlot[item.slot] = []
    bySlot[item.slot].push(item)
  }
  const slots = Object.keys(SLOT_LABELS).filter((slot) => bySlot[slot])

  async function toggle(item, isEquipped) {
    setBusy(true)
    setMessage('')
    try {
      await (isEquipped ? unequipSlot(item.slot) : equipItem(item.id))
      await refresh()
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="inventory-page">
      <header className="inventory-header">
        <h1>Inventory</h1>
        <div>
          <Link className="pixel-btn pixel-btn--ghost" to="/avatar">
            Edit character
          </Link>{' '}
          <Link className="pixel-btn pixel-btn--gold" to="/shop">
            Shop
          </Link>
        </div>
      </header>

      <p className="inventory-message" role="status">
        {message}
      </p>

      <div className="inventory-layout">
        <div className="inventory-preview">
          <PixelAvatar avatar={avatar} equipped={equippedAssets} size={192} />
          <p>Equipped: {equippedRows.length}</p>
        </div>

        <div className="inventory-items">
          {loaded && slots.length === 0 && (
            <p>
              Your inventory is empty. Visit the <Link to="/shop">shop</Link> to get your first
              item.
            </p>
          )}

          {slots.map((slot) => (
            <div key={slot} className="inventory-group">
              <h2>{SLOT_LABELS[slot]}</h2>
              <ul className="inventory-grid">
                {bySlot[slot].map((item) => {
                  const isEquipped = equippedIds.has(item.id)
                  return (
                    <li
                      key={item.id}
                      className={`inventory-card rarity-${item.rarity}${isEquipped ? ' is-equipped' : ''}`}
                    >
                      <PixelAvatar
                        avatar={avatar}
                        equipped={item.asset ? { [item.slot]: item.asset } : {}}
                        size={64}
                      />
                      <h3>{item.name}</h3>
                      <p className="inventory-rarity">{item.rarity}</p>
                      <button
                        type="button"
                        className="pixel-btn pixel-btn--ghost"
                        disabled={busy}
                        aria-pressed={isEquipped}
                        onClick={() => toggle(item, isEquipped)}
                      >
                        {isEquipped ? 'Unequip' : 'Equip'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}