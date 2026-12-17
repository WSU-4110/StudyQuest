import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Inventory from '../InventoryPage.jsx'
import ShopPage from '../../Shop-Page/ShopPage.jsx'
import { frameClass, getFrameByAsset } from '../../lib/profileFrames.js'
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
const OMORI = { id: 'frame_omori', name: 'Daydream Frame', slot: 'frame', price: 300, required_level: 3, rarity: 'rare', asset: 'frame/omori' }

function show(page) {
  return render(<MemoryRouter>{page}</MemoryRouter>)
}

beforeEach(() => {
  vi.clearAllMocks()
  shop.loadInventory.mockResolvedValue([])
  shop.loadEquipped.mockResolvedValue([])
  shop.loadShopItems.mockResolvedValue([PLAIN, WOOD, GOTHIC, ROYAL, NOOB, OMORI])
})

afterEach(cleanup)

describe('profile frames', () => {
  it('falls back to the purple frame', () => {
    expect(getFrameByAsset(undefined).key).toBe('plain')
    expect(getFrameByAsset('frame/unknown').key).toBe('plain')
    expect(getFrameByAsset('frame/wood').key).toBe('wood')
    expect(frameClass(getFrameByAsset('frame/gothic'))).toContain('hall-frame--gothic')
  })

  it('gives everyone purple and sends them to the shop for the others', async () => {
    show(<Inventory />)
    expect(await screen.findByRole('button', { name: /Legacy.*In use/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Wooden.*Buy in shop/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gothic.*Buy in shop/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Royal.*Buy in shop/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Noob.*Buy in shop/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: /Daydream.*Buy in shop/ })).toBeTruthy()
  })

  it('switches between owned frames and back to purple', async () => {
    shop.loadInventory.mockResolvedValue([WOOD, GOTHIC].map((item) => ({ item_id: item.id, shop_items: item })))
    shop.loadEquipped.mockResolvedValue([{ slot: 'frame', item_id: GOTHIC.id, shop_items: GOTHIC }])
    show(<Inventory />)
    expect(await screen.findByRole('button', { name: /Gothic.*In use/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Wooden.*Owned/ }))
    await waitFor(() => expect(shop.equipItem).toHaveBeenCalledWith('frame_wood'))
    await waitFor(() => expect(screen.getByRole('button', { name: /Legacy/ }).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: /Legacy/ }))
    await waitFor(() => expect(shop.unequipSlot).toHaveBeenCalledWith('frame'))
  })

  it('sells the wooden, gothic, royal, noob and daydream frames and leaves the free one out of the shop', async () => {
    const { container } = show(<ShopPage />)
    expect(await screen.findByRole('button', { name: '500 coins' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '150 coins' })).toBeTruthy()
    expect(container.querySelector('.hall-frame--wood')).toBeTruthy()
    expect(container.querySelector('.hall-frame--gothic')).toBeTruthy()
    expect(container.querySelector('.hall-frame--royal')).toBeTruthy()
    expect(container.querySelector('.hall-frame--noob')).toBeTruthy()
    expect(container.querySelector('.hall-frame--omori')).toBeTruthy()
    expect(screen.queryByText('Purple Frame (Legacy)')).toBeNull()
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
