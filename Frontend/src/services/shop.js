import { supabase } from '../lib/supabaseClient.js'

function db() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

function unwrap({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

export async function getUserId(authUserId) {
  const row = unwrap(
    await db().from('users').select('user_id').eq('auth_user_id', authUserId).maybeSingle(),
  )
  return row?.user_id ?? null
}

export async function loadShopItems() {
  return unwrap(
    await db()
      .from('shop_items')
      .select('*')
      .eq('active', true)
      .order('required_level')
      .order('price'),
  )
}

export async function loadOwnedIds(userId) {
  const rows = unwrap(await db().from('inventory').select('item_id').eq('user_id', userId))
  return new Set(rows.map((row) => row.item_id))
}

// Rows look like { slot, item_id, shop_items: { asset, name } }
export async function loadEquipped(userId) {
  return unwrap(
    await db()
      .from('equipped')
      .select('slot, item_id, shop_items(asset, name)')
      .eq('user_id', userId),
  )
}

// { hat: 'head/crown', face: 'face/sunglasses' } is what PixelAvatar wants
export function toAssetMap(rows = []) {
  return Object.fromEntries(
    rows.filter((row) => row.shop_items?.asset).map((row) => [row.slot, row.shop_items.asset]),
  )
}

export async function purchaseItem(itemId) {
  const result = unwrap(await db().rpc('purchase_item', { p_item_id: itemId }))
  // The navbar already listens for this and refreshes the coin count.
  window.dispatchEvent(new Event('studyquest:rewards-updated'))
  return result
}

export async function equipItem(itemId) {
  unwrap(await db().rpc('equip_item', { p_item_id: itemId }))
  window.dispatchEvent(new Event('studyquest:avatar-updated'))
}

export async function unequipSlot(slot) {
  unwrap(await db().rpc('unequip_slot', { p_slot: slot }))
  window.dispatchEvent(new Event('studyquest:avatar-updated'))
}

export async function loadInventory(userId) {
  return unwrap(
    await db()
      .from('inventory')
      .select('item_id, acquired_at, shop_items(*)')
      .eq('user_id', userId)
      .order('acquired_at', { ascending: false }),
  )
}