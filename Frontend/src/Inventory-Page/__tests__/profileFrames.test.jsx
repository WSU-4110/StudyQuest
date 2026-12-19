import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Inventory from '../InventoryPage.jsx'
import ShopPage from '../../Shop-Page/ShopPage.jsx'
import { frameClass, getFrameByAsset } from '../../lib/profileFrames.js'
import * as achievements from '../../services/achievements.js'
import * as shop from '../../services/shop.js'

const SESSION = { user: { id: 'auth-1' } }

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({ useAuth: () => ({ session: SESSION }) }))
vi.mock('../../lib/useMyAvatar.js', () => ({
  HIDDEN: {},
  default: () => ({ avatar: {}, equipped: {}, ready: true }),
}))
vi.mock('../../services/rewards.js', () => ({
  getPlayerRewards: vi.fn().mockResolvedValue({ level: 9, currency: 900 }),
}))
vi.mock('../../services/achievements.js', async (importOriginal) => ({
  ...(await importOriginal()),
  refreshMyAchievements: vi.fn().mockResolvedValue(0),
  getMyEarnedTitles: vi.fn(),
  setProfileTitle: vi.fn().mockResolvedValue(),
}))
vi.mock('../../services/shop.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUserId: vi.fn().mockResolvedValue(1),
  loadShopItems: vi.fn(),
  loadOwnedIds: vi.fn().mockResolvedValue(new Set()),
  loadInventory: vi.fn(),
  loadEquipped: vi.fn(),
  equipItem: vi.fn().mockResolvedValue(),
  unequipSlot: vi.fn().mockResolvedValue(),
}))

const PLAIN = { id: 'frame_plain', name: 'Purple Frame (Legacy)', slot: 'frame', price: 0, required_level: 1, rarity: 'common', asset: 'frame/plain' }
const WOOD = { id: 'frame_wood', name: 'Wooden Frame', slot: 'frame', price: 150, required_level: 2, rarity: 'uncommon', asset: 'frame/wood' }
const GOTHIC = { id: 'frame_gothic', name: 'Gothic Frame', slot: 'frame', price: 500, required_level: 5, rarity: 'epic', asset: 'frame/gothic' }
const ROYAL = { id: 'frame_royal', name: 'Royal Frame', slot: 'frame', price: 1000, required_level: 8, rarity: 'legendary', asset: 'frame/royal' }
const NOOB = { id: 'frame_noob', name: 'Noob Frame', slot: 'frame', price: 750, required_level: 6, rarity: 'legendary', asset: 'frame/noob' }
const APOCALYPTIC = { id: 'frame_apocalyptic', name: 'Apocalyptic Frame', slot: 'frame', price: 900, required_level: 7, rarity: 'legendary', asset: 'frame/apocalyptic' }
const FROZEN = { id: 'frame_frozen', name: 'Frozen Frame', slot: 'frame', price: 600, required_level: 5, rarity: 'epic', asset: 'frame/frozen' }
const FOREST = { id: 'frame_forest', name: 'Enchanted Forest Frame', slot: 'frame', price: 550, required_level: 5, rarity: 'epic', asset: 'frame/forest' }
const SEA = { id: 'frame_sea', name: 'Deep Sea Frame', slot: 'frame', price: 600, required_level: 5, rarity: 'epic', asset: 'frame/sea' }
const SAKURA = { id: 'frame_sakura', name: 'Sakura Frame', slot: 'frame', price: 600, required_level: 5, rarity: 'epic', asset: 'frame/sakura' }
const CELESTIAL = { id: 'frame_celestial', name: 'Celestial Frame', slot: 'frame', price: 850, required_level: 7, rarity: 'legendary', asset: 'frame/celestial' }
const OMORI = { id: 'frame_omori', name: 'Daydream Frame', slot: 'frame', price: 300, required_level: 3, rarity: 'rare', asset: 'frame/omori' }

function show(page) {
  return render(<MemoryRouter>{page}</MemoryRouter>)
}

beforeEach(() => {
  vi.clearAllMocks()
  shop.loadInventory.mockResolvedValue([])
  shop.loadEquipped.mockResolvedValue([])
  achievements.getMyEarnedTitles.mockResolvedValue([])
  shop.loadShopItems.mockResolvedValue([PLAIN, WOOD, GOTHIC, ROYAL, NOOB, CELESTIAL, SAKURA, SEA, FOREST, FROZEN, APOCALYPTIC, OMORI])
})

afterEach(cleanup)

describe('profile frames', () => {
  it('falls back to the purple frame', () => {
    expect(getFrameByAsset(undefined).key).toBe('plain')
    expect(getFrameByAsset('frame/unknown').key).toBe('plain')
    expect(getFrameByAsset('frame/wood').key).toBe('wood')
    expect(frameClass(getFrameByAsset('frame/gothic'))).toContain('hall-frame--gothic')
  })

  it('shows the free purple frame as an inventory card and leaves unowned frames to the shop', async () => {
    const { container } = show(<Inventory />)
    expect(await screen.findByRole('button', { name: /Purple \(Legacy\) Frame: in use/ })).toBeTruthy()
    expect(container.querySelectorAll('.inventory-card')).toHaveLength(2)
    expect(container.querySelector('.inventory-card .hall-frame--plain')).toBeTruthy()
    expect(screen.queryByText(/Gothic/)).toBeNull()
  })

  it('shows owned frames as cards like other cosmetics and switches between them', async () => {
    shop.loadInventory.mockResolvedValue([WOOD, GOTHIC].map((item) => ({ item_id: item.id, shop_items: item })))
    shop.loadEquipped.mockResolvedValue([{ slot: 'frame', item_id: GOTHIC.id, shop_items: GOTHIC }])
    const { container } = show(<Inventory />)
    expect(await screen.findByRole('button', { name: 'Gothic Frame: in use' })).toBeTruthy()
    expect(container.querySelector('.inventory-card.rarity-epic.is-equipped .hall-frame--gothic')).toBeTruthy()
    expect(container.querySelector('.inventory-card.rarity-uncommon .hall-frame--wood')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Use Wooden Frame' }))
    await waitFor(() => expect(shop.equipItem).toHaveBeenCalledWith('frame_wood'))
    await waitFor(() => expect(screen.getByRole('button', { name: /Use Purple/ }).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: /Use Purple/ }))
    await waitFor(() => expect(shop.unequipSlot).toHaveBeenCalledWith('frame'))
  })

  it('sells the wooden, gothic, royal, noob, apocalyptic and daydream frames and leaves the free one out of the shop', async () => {
    const { container } = show(<ShopPage />)
    expect(await screen.findByRole('button', { name: '500 coins' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '150 coins' })).toBeTruthy()
    expect(container.querySelector('.hall-frame--wood')).toBeTruthy()
    expect(container.querySelector('.hall-frame--gothic')).toBeTruthy()
    expect(container.querySelector('.hall-frame--royal')).toBeTruthy()
    expect(container.querySelector('.hall-frame--noob')).toBeTruthy()
    expect(container.querySelector('.hall-frame--celestial')).toBeTruthy()
    expect(container.querySelector('.hall-frame--sakura')).toBeTruthy()
    expect(container.querySelector('.hall-frame--sea')).toBeTruthy()
    expect(container.querySelector('.hall-frame--forest')).toBeTruthy()
    expect(container.querySelector('.hall-frame--frozen')).toBeTruthy()
    expect(container.querySelector('.hall-frame--apocalyptic')).toBeTruthy()
    expect(container.querySelector('.hall-frame--omori')).toBeTruthy()
    expect(screen.queryByText('Purple Frame (Legacy)')).toBeNull()
  })

  it('starts the inventory on All and filters it by category', async () => {
    const own = (id, name, slot, asset) => ({ item_id: id, shop_items: { id, name, slot, price: 100, required_level: 1, rarity: 'rare', asset } })
    shop.loadInventory.mockResolvedValue([
      own('hat_crown', 'Crown', 'hat', 'head/crown'),
      own('aura_flame', 'Flame Aura', 'background', 'aura/flame'),
      own('aura_frost', 'Frost Aura', 'background', 'aura/frost'),
    ])
    const { container } = show(<Inventory />)

    const all = await screen.findByRole('button', { name: 'All' })
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelectorAll('.inventory-grid > li')).toHaveLength(5)
    expect(screen.queryByRole('button', { name: 'Face' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Auras' }))
    expect(container.querySelectorAll('.inventory-grid > li')).toHaveLength(2)
    expect(container.querySelector('.inventory-grid').textContent).not.toContain('Crown')

    fireEvent.click(screen.getByRole('button', { name: 'Hats' }))
    expect(container.querySelectorAll('.inventory-grid > li')).toHaveLength(1)
    expect(container.querySelector('.inventory-grid').textContent).toContain('Crown')

    fireEvent.click(screen.getByRole('button', { name: 'Frames' }))
    expect(container.querySelectorAll('.inventory-grid > li')).toHaveLength(1)

    fireEvent.click(all)
    expect(container.querySelectorAll('.inventory-grid > li')).toHaveLength(5)
  })

  it('starts on All and filters the shop by category', async () => {
    const wings = { id: 'back_angel', name: 'Angel Wings', slot: 'back', price: 400, required_level: 4, rarity: 'epic', asset: 'back/angel-wings' }
    const aura = { id: 'aura_flame', name: 'Flame Aura', slot: 'background', price: 750, required_level: 6, rarity: 'legendary', asset: 'aura/flame' }
    shop.loadShopItems.mockResolvedValue([wings, aura, GOTHIC, ROYAL])
    const { container } = show(<ShopPage />)
    const names = () => [...container.querySelectorAll('.shop-card h2')].map((heading) => heading.textContent)

    const all = await screen.findByRole('button', { name: 'All' })
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(names()).toEqual(['Angel Wings', 'Flame Aura', 'Gothic Frame', 'Royal Frame'])
    expect(screen.queryByRole('button', { name: 'Hats' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Auras' }))
    expect(names()).toEqual(['Flame Aura'])
    expect(all.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: 'Frames' }))
    expect(names()).toEqual(['Gothic Frame', 'Royal Frame'])

    fireEvent.click(all)
    expect(names()).toHaveLength(4)
  })

  it('shows only the item for sale on each shop preview, not what the player is wearing', async () => {
    const wings = { id: 'back_angel', name: 'Angel Wings', slot: 'back', price: 400, required_level: 4, rarity: 'epic', asset: 'back/angel-wings' }
    const halo = { id: 'head_halo', name: 'Angel Halo', slot: 'head', price: 200, required_level: 2, rarity: 'rare', asset: 'head/angel-halo' }
    shop.loadShopItems.mockResolvedValue([wings, halo, GOTHIC])
    shop.loadOwnedIds.mockResolvedValue(new Set([wings.id]))
    shop.loadEquipped.mockResolvedValue([{ slot: 'back', item_id: wings.id, shop_items: wings }])
    const { container } = show(<ShopPage />)

    expect(await screen.findByRole('button', { name: 'Unequip' })).toBeTruthy()
    const cards = [...container.querySelectorAll('.shop-card')]
    expect(cards).toHaveLength(3)
    expect(cards.map((card) => card.querySelectorAll('[data-layer="back"] rect').length > 0)).toEqual([true, false, false])
  })
})

describe('achievement titles in the inventory', () => {
  const EARNED = [
    { achievement_id: 'first_steps', title: 'Apprentice', is_selected: true },
    { achievement_id: 'quiz_master', title: 'Quiz Master', is_selected: false },
  ]
  const BAT = { id: 'title_bat', name: 'Dark Vigilante', slot: 'title', price: 800, required_level: 7, rarity: 'legendary', asset: 'title/bat' }

  it('lists the default and earned titles and switches to another one', async () => {
    achievements.getMyEarnedTitles.mockResolvedValue(EARNED)
    const { container } = show(<Inventory />)

    expect(await screen.findByRole('button', { name: 'Apprentice title: in use' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Use Novice title' })).toBeTruthy()
    expect(container.querySelector('.titled-name--quiz-master')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Use Quiz Master title' }))
    await waitFor(() => expect(achievements.setProfileTitle).toHaveBeenCalledWith('quiz_master'))
    expect(shop.unequipSlot).not.toHaveBeenCalled()
  })

  it('takes off a shop title so the earned title shows', async () => {
    achievements.getMyEarnedTitles.mockResolvedValue(EARNED)
    shop.loadInventory.mockResolvedValue([{ item_id: BAT.id, shop_items: BAT }])
    shop.loadEquipped.mockResolvedValue([{ slot: 'title', item_id: BAT.id, shop_items: BAT }])
    show(<Inventory />)

    fireEvent.click(await screen.findByRole('button', { name: 'Use Apprentice title' }))
    await waitFor(() => expect(achievements.setProfileTitle).toHaveBeenCalledWith('first_steps'))
    expect(shop.unequipSlot).toHaveBeenCalledWith('title')
  })

  it('goes back to the default title', async () => {
    achievements.getMyEarnedTitles.mockResolvedValue(EARNED)
    show(<Inventory />)

    fireEvent.click(await screen.findByRole('button', { name: 'Use Novice title' }))
    await waitFor(() => expect(achievements.setProfileTitle).toHaveBeenCalledWith(null))
  })
})
