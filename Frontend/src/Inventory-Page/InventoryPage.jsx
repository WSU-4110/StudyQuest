import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { getPage } from '../lib/paging.js'
import Pager from '../components/Pager.jsx'
import { getFrameByAsset } from '../lib/profileFrames.js'
import FramePicker from './FramePicker.jsx'
import {
  equipItem,
  getUserId,
  loadEquipped,
  loadInventory,
  unequipSlot,
} from '../services/shop.js'
import './InventoryPage.css'

const SLOT_LABELS = {
  hat: 'Hat',
  face: 'Face',
  back: 'Back',
  armor: 'Armor',
  weapon: 'Weapon',
  background: 'Background',
  title: 'Title',
}

// The player's owned items, grouped by slot, with equip buttons. Shown in
// the Inventory tab on their own profile, whose avatar shows what's on.
export default function Inventory() {
  const { session } = useAuth()
  const { avatar, ready } = useMyAvatar()
  const authId = session?.user?.id ?? null

  const [inventory, setInventory] = useState([])
  const [equippedRows, setEquippedRows] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [pageIndex, setPageIndex] = useState(0)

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

  // group owned items by slot
  const bySlot = {}
  for (const row of inventory) {
    const item = row.shop_items
    if (!item) continue
    if (!bySlot[item.slot]) bySlot[item.slot] = []
    bySlot[item.slot].push(item)
  }
  const slots = Object.keys(SLOT_LABELS).filter((slot) => bySlot[slot])
  // In slot order, 8 to a page (two rows), with arrows for the rest.
  const owned = slots.flatMap((slot) => bySlot[slot].map((item) => ({ item, slot })))
  const itemPage = getPage(owned, pageIndex, 8)
  const equippedCount = owned.filter(({ item }) => equippedIds.has(item.id)).length
  const ownedIds = new Set(inventory.map((row) => row.item_id))
  const frameRow = equippedRows.find((row) => row.slot === 'frame')

  async function run(action) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      await refresh()
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="inventory">
      <div className="inventory-header">
        <p className="inventory-summary">
          {loaded
            ? `${owned.length} ${owned.length === 1 ? 'item' : 'items'} · ${equippedCount} equipped`
            : 'Loading inventory...'}
        </p>
        <Link className="pixel-btn pixel-btn--gold inventory-shop-link" to="/shop">
          Shop
        </Link>
      </div>

      <p className="inventory-message" role="status">
        {message}
      </p>

      {loaded && (
        <FramePicker
          current={getFrameByAsset(frameRow?.shop_items?.asset)}
          ownedIds={ownedIds}
          busy={busy}
          onChoose={(frame) =>
            run(() => (frame.itemId ? equipItem(frame.itemId) : unequipSlot('frame')))
          }
        />
      )}

      {loaded && slots.length === 0 && (
        <p className="inventory-empty">
          You have nothing to wear yet. Visit the <Link to="/shop">shop</Link> to get your
          first item.
        </p>
      )}

      {/* One grid, in slot order, with the slot named on each card. */}
      {owned.length > 0 && (
        <>
          <ul className="inventory-grid">
            {itemPage.items.map(({ item, slot }) => {
              const isEquipped = equippedIds.has(item.id)
              return (
                <li
                  key={item.id}
                  className={`inventory-card rarity-${item.rarity}${isEquipped ? ' is-equipped' : ''}`}
                >
                  <span className="inventory-gem" aria-hidden="true" />
                  <div className="inventory-display">
                    <PixelAvatar
                      avatar={avatar}
                      equipped={item.asset ? { [item.slot]: item.asset } : {}}
                      size={64}
                      style={ready ? undefined : HIDDEN}
                    />
                  </div>
                  <h3>{item.name}</h3>
                  <p className="inventory-rarity">
                    <span className="inventory-slot">{SLOT_LABELS[slot]}</span>
                    {' · '}
                    {item.rarity}
                  </p>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--ghost"
                    disabled={busy}
                    aria-pressed={isEquipped}
                    onClick={() =>
                      run(() => (isEquipped ? unequipSlot(item.slot) : equipItem(item.id)))
                    }
                  >
                    {isEquipped ? 'Unequip' : 'Equip'}
                  </button>
                </li>
              )
            })}
          </ul>

          <Pager
            label="Items"
            page={itemPage.page}
            pageCount={itemPage.pageCount}
            onChange={setPageIndex}
          />
        </>
      )}
    </div>
  )
}