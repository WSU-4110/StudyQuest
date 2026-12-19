import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../Auth-Page/AuthContext.jsx'
import PixelAvatar from '../components/PixelAvatar.jsx'
import useMyAvatar, { HIDDEN } from '../lib/useMyAvatar.js'
import { getPage } from '../lib/paging.js'
import Pager from '../components/Pager.jsx'
import { PROFILE_FRAMES, getFrameByAsset } from '../lib/profileFrames.js'
import FramePreview from '../components/FramePreview.jsx'
import TitlePreview from '../components/TitlePreview.jsx'
import { cosmeticTitle } from '../lib/titleCosmetics.js'
import {
  DEFAULT_TITLE,
  getMyEarnedTitles,
  refreshMyAchievements,
  setProfileTitle,
} from '../services/achievements.js'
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
  background: 'Aura',
  title: 'Title',
  frame: 'Frame',
}

const FILTER_LABELS = {
  hat: 'Hats',
  face: 'Face',
  back: 'Back',
  armor: 'Armor',
  weapon: 'Weapons',
  background: 'Auras',
  title: 'Titles',
  frame: 'Frames',
}

const NOTHING_WORN = {}

async function loadEarnedTitles() {
  try {
    await refreshMyAchievements()
    return await getMyEarnedTitles()
  } catch {
    return []
  }
}

async function applyEarnedTitle(achievementId, title, wearingCosmetic) {
  if (wearingCosmetic) await unequipSlot('title')
  await setProfileTitle(achievementId)
  window.dispatchEvent(new CustomEvent('studyquest:title-updated', { detail: title }))
}

// The player's owned items, grouped by slot, with equip buttons. Shown in
// the Inventory tab on their own profile, whose avatar shows what's on.
export default function Inventory() {
  const { session } = useAuth()
  const { avatar, ready } = useMyAvatar()
  const authId = session?.user?.id ?? null

  const [inventory, setInventory] = useState([])
  const [equippedRows, setEquippedRows] = useState([])
  const [earnedTitles, setEarnedTitles] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [pageIndex, setPageIndex] = useState(0)
  const [category, setCategory] = useState('all')

  const refresh = useCallback(async () => {
    const userId = await getUserId(authId)
    const [items, rows, titles] = await Promise.all([
      loadInventory(userId),
      loadEquipped(userId),
      loadEarnedTitles(),
    ])
    setInventory(items)
    setEquippedRows(rows)
    setEarnedTitles(titles)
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
  const ownedIds = new Set(inventory.map((row) => row.item_id))
  const frameRow = equippedRows.find((row) => row.slot === 'frame')
  const currentFrame = getFrameByAsset(frameRow?.shop_items?.asset)
  const frames = PROFILE_FRAMES.filter((frame) => frame.free || ownedIds.has(frame.itemId))
  const wearingCosmeticTitle = equippedRows.some((row) => row.slot === 'title')
  const selectedTitle = earnedTitles.find((title) => title.is_selected)
  const achievementTitles = [
    { achievementId: null, title: DEFAULT_TITLE, rarity: 'common' },
    ...earnedTitles.map((title) => ({
      achievementId: title.achievement_id,
      title: title.title,
      rarity: 'achievement',
    })),
  ].map((entry) => ({
    slot: 'title',
    achievement: {
      ...entry,
      inUse: !wearingCosmeticTitle && (selectedTitle?.achievement_id ?? null) === entry.achievementId,
    },
    item: {
      id: `achievement_${entry.achievementId ?? 'default'}`,
      name: entry.title,
      rarity: 'common',
    },
  }))
  const wearable = Object.keys(SLOT_LABELS).filter((slot) => slot !== 'frame' && bySlot[slot])
  const worn = Object.keys(SLOT_LABELS).filter(
    (slot) => slot !== 'frame' && (slot === 'title' || bySlot[slot]),
  )
  const slots = [...worn, 'frame']
  // In slot order, 8 to a page (two rows), with arrows for the rest.
  const owned = [
    ...worn.flatMap((slot) => [
      ...(slot === 'title' ? achievementTitles : []),
      ...(bySlot[slot] ?? []).map((item) => ({ item, slot })),
    ]),
    ...frames.map((frame) => ({
      frame,
      slot: 'frame',
      item: (bySlot.frame ?? []).find((item) => item.id === frame.itemId) ?? {
        id: `frame_${frame.key}`,
        name: `${frame.name} Frame`,
        rarity: 'common',
      },
    })),
  ]
  const filter = slots.includes(category) ? category : 'all'
  const shown = filter === 'all' ? owned : owned.filter(({ slot }) => slot === filter)
  const itemPage = getPage(shown, pageIndex, 8)
  const isOn = ({ item, frame, achievement }) => {
    if (achievement) return achievement.inUse
    return frame ? frame.key === currentFrame.key : equippedIds.has(item.id)
  }
  const equippedCount = owned.filter(isOn).length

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

      {loaded && wearable.length === 0 && (
        <p className="inventory-empty">
          You have nothing to wear yet. Visit the <Link to="/shop">shop</Link> to get your
          first item.
        </p>
      )}

      {/* One grid, in slot order, with the slot named on each card. */}
      {loaded && (
        <>
          {slots.length > 1 && (
            <div className="inventory-filters" role="group" aria-label="Filter items">
              {['all', ...slots].map((key) => (
                <button
                  key={key}
                  type="button"
                  className="pixel-btn pixel-btn--ghost inventory-filter"
                  aria-pressed={filter === key}
                  onClick={() => {
                    setCategory(key)
                    setPageIndex(0)
                  }}
                >
                  {key === 'all' ? 'All' : FILTER_LABELS[key]}
                </button>
              ))}
            </div>
          )}

          <ul className="inventory-grid">
            {itemPage.items.map((entry) => {
              const { item, slot, frame, achievement } = entry
              const isEquipped = isOn(entry)
              return (
                <li
                  key={item.id}
                  className={`inventory-card rarity-${item.rarity}${isEquipped ? ' is-equipped' : ''}`}
                >
                  <span className="inventory-gem" aria-hidden="true" />
                  <div className="inventory-display">
                    {slot === 'title' ? (
                      <TitlePreview title={cosmeticTitle(item.asset) ?? item.name} />
                    ) : frame ? (
                      <FramePreview
                        frame={frame}
                        avatar={avatar}
                        equipped={NOTHING_WORN}
                        style={ready ? undefined : HIDDEN}
                      />
                    ) : (
                      <PixelAvatar
                        avatar={avatar}
                        equipped={item.asset ? { [item.slot]: item.asset } : {}}
                        size={64}
                        style={ready ? undefined : HIDDEN}
                      />
                    )}
                  </div>
                  <h3>{item.name}</h3>
                  <p className="inventory-rarity">
                    <span className="inventory-slot">{SLOT_LABELS[slot]}</span>
                    {' · '}
                    {achievement?.rarity ?? item.rarity}
                  </p>
                  {achievement ? (
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--ghost"
                      disabled={busy}
                      aria-pressed={isEquipped}
                      aria-label={isEquipped ? `${item.name} title: in use` : `Use ${item.name} title`}
                      onClick={() =>
                        !isEquipped &&
                        run(() =>
                          applyEarnedTitle(achievement.achievementId, achievement.title, wearingCosmeticTitle),
                        )
                      }
                    >
                      {isEquipped ? 'In use' : 'Use'}
                    </button>
                  ) : frame ? (
                    <button
                      type="button"
                      className="pixel-btn pixel-btn--ghost"
                      disabled={busy}
                      aria-pressed={isEquipped}
                      aria-label={isEquipped ? `${item.name}: in use` : `Use ${item.name}`}
                      onClick={() =>
                        !isEquipped &&
                        run(() => (frame.itemId ? equipItem(frame.itemId) : unequipSlot('frame')))
                      }
                    >
                      {isEquipped ? 'In use' : 'Use'}
                    </button>
                  ) : (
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
                  )}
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