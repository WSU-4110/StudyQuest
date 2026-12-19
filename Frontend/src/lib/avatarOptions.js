// Choices for the avatar editor. users.avatar stores option ids (names), so
// shades can be tuned later without touching saved avatars. A colour picked by
// hand is stored as its #rrggbb code and its shades are worked out from it.

export const BODIES = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
]

// Arrow order for each body.
export const HAIR_STYLES = {
  female: [
    'wavy', 'swept', 'straight', 'pin', 'curtain-bangs',
    'layered', 'wolf-cut', 'long-side-part', 'shoulder-length', 'bob',
    'long-straight',
  ],
  male: [
    'short', 'shaggy', 'curtains', 'mohawk', 'mullet',
    'surfer', 'messy', 'messy-long', 'messy-fringe', 'textured-crop',
    'curly-top',
  ],
}

export const HAIR_COLORS = [
  { id: 'brown', label: 'Brown', outline: '#3a2a30', base: '#7a4a2c', shade: '#55311d', highlight: '#a06a42' },
  { id: 'black', label: 'Black', outline: '#17121b', base: '#37313f', shade: '#27222e', highlight: '#5a5266' },
  { id: 'blonde', label: 'Blonde', outline: '#4a2f24', base: '#dcab4e', shade: '#b27f31', highlight: '#f4d581' },
  { id: 'ginger', label: 'Ginger', outline: '#3f2224', base: '#bc572b', shade: '#8a381b', highlight: '#e4844a' },
  { id: 'silver', label: 'Silver', outline: '#3b374a', base: '#b4b2c4', shade: '#86849a', highlight: '#e2e1ec' },
  { id: 'pink', label: 'Pink', outline: '#46233a', base: '#d9699a', shade: '#a84472', highlight: '#f5a3c6' },
  { id: 'blue', label: 'Blue', outline: '#1f2347', base: '#4a72c4', shade: '#324f90', highlight: '#7ea6ee' },
]

// features colours the eyes and mouth, which are darker on the darkest skins.
export const SKIN_TONES = [
  { id: 'fair', label: 'Fair', base: '#fcdfc5', highlight: '#fff0e2', shade: '#e7b795', features: '#3a2a30' },
  { id: 'light', label: 'Light', base: '#f6c8a2', highlight: '#ffdcc0', shade: '#dea07a', features: '#3a2a30' },
  { id: 'tan', label: 'Tan', base: '#d5a57f', highlight: '#e6bc99', shade: '#b1815e', features: '#3a2a30' },
  { id: 'medium', label: 'Medium', base: '#bd7f54', highlight: '#d2976c', shade: '#975b38', features: '#3a2a30' },
  { id: 'brown', label: 'Brown', base: '#97603f', highlight: '#ad7552', shade: '#74432a', features: '#170c0f' },
  { id: 'deep', label: 'Deep', base: '#7d4d36', highlight: '#935f46', shade: '#603827', features: '#170c0f' },
]

// The two bodies use the shirt's shade tone differently.
export const SHIRT_COLORS = [
  { id: 'cream', label: 'Cream', base: '#fcebd0', shadeFemale: '#c9b18d', shadeMale: '#c9b18d' },
  { id: 'teal', label: 'Teal', base: '#2f9a8a', shadeFemale: '#237769', shadeMale: '#0e4b46' },
  { id: 'red', label: 'Red', base: '#c4414b', shadeFemale: '#9e323c', shadeMale: '#7e2230' },
  { id: 'orange', label: 'Orange', base: '#e07b3c', shadeFemale: '#b8602b', shadeMale: '#9a4a1c' },
  { id: 'yellow', label: 'Yellow', base: '#ebc23f', shadeFemale: '#c59f2d', shadeMale: '#a9831f' },
  { id: 'green', label: 'Green', base: '#5a9c4b', shadeFemale: '#47803b', shadeMale: '#2f5f28' },
  { id: 'blue', label: 'Blue', base: '#4a72c4', shadeFemale: '#3a5ba2', shadeMale: '#28407a' },
  { id: 'purple', label: 'Purple', base: '#8a5cc0', shadeFemale: '#70499f', shadeMale: '#52337c' },
  { id: 'pink', label: 'Pink', base: '#d9699a', shadeFemale: '#b35280', shadeMale: '#8f3763' },
  { id: 'charcoal', label: 'Charcoal', base: '#55515f', shadeFemale: '#44404e', shadeMale: '#2b2833' },
]

export const PANTS_COLORS = [
  { id: 'slate', label: 'Slate', base: '#3a3e58' },
  { id: 'denim', label: 'Denim', base: '#3b4a7a' },
  { id: 'black', label: 'Black', base: '#26242d' },
  { id: 'brown', label: 'Brown', base: '#6e4a34' },
  { id: 'khaki', label: 'Khaki', base: '#a89468' },
  { id: 'olive', label: 'Olive', base: '#5c6638' },
  { id: 'burgundy', label: 'Burgundy', base: '#6e2f3f' },
  { id: 'grey', label: 'Grey', base: '#7a7d8c' },
  { id: 'teal', label: 'Teal', base: '#2c6a6a' },
  { id: 'cream', label: 'Cream', base: '#d8c8a6' },
]

export const SHOE_COLORS = [
  { id: 'cream', label: 'Cream', base: '#fcebd0' },
  { id: 'tan', label: 'Tan', base: '#ae6a40' },
  { id: 'black', label: 'Black', base: '#26242d' },
  { id: 'white', label: 'White', base: '#eef0f5' },
  { id: 'red', label: 'Red', base: '#c4414b' },
  { id: 'blue', label: 'Blue', base: '#4a72c4' },
]

// Swatch rows in the editor: which saved key each row sets and its options.
export const COLOR_ROWS = [
  { key: 'hairColor', label: 'Hair colour', options: HAIR_COLORS, swatch: (o) => o.base },
  { key: 'skin', label: 'Skin', options: SKIN_TONES, swatch: (o) => o.base },
  { key: 'shirt', label: 'Shirt', options: SHIRT_COLORS, swatch: (o) => o.base },
  { key: 'pants', label: 'Pants', options: PANTS_COLORS, swatch: (o) => o.base },
  { key: 'shoes', label: 'Shoes', options: SHOE_COLORS, swatch: (o) => o.base },
]

const DEFAULTS = {
  female: { body: 'female', hair: 'wavy', hairColor: 'brown', skin: 'light', shirt: 'cream', pants: 'slate', shoes: 'cream' },
  male: { body: 'male', hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'teal', pants: 'denim', shoes: 'tan' },
}

const OPTIONS_BY_KEY = Object.fromEntries(COLOR_ROWS.map((row) => [row.key, row.options]))

const findOption = (options, id) => options.find((option) => option.id === id)

const toRgb = (hex) => [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16))
const toHex = (rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`

function mix(hex, target, amount) {
  const to = toRgb(target)
  return toHex(toRgb(hex).map((value, index) => value + (to[index] - value) * amount))
}

const darken = (hex, amount) => mix(hex, '#000000', amount)
const lighten = (hex, amount) => mix(hex, '#ffffff', amount)

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((value) => {
    const part = value / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function skinFeatures(base) {
  const light = luminance(base)
  if (light > 0.2) return '#3a2a30'
  return light > 0.04 ? '#170c0f' : '#f3e6d8'
}

const CUSTOM_TONES = {
  hairColor: (base) => ({
    outline: mix(base, '#1b1622', 0.72),
    shade: darken(base, 0.28),
    highlight: lighten(base, 0.3),
  }),
  skin: (base) => ({
    highlight: lighten(base, 0.35),
    shade: darken(base, 0.18),
    features: skinFeatures(base),
  }),
  shirt: (base) => ({ shadeFemale: darken(base, 0.2), shadeMale: darken(base, 0.4) }),
  pants: () => ({}),
  shoes: () => ({}),
}

// The option for a saved value: a preset by id, or one built from a #rrggbb code.
export function colorOption(key, value) {
  if (!isHexColor(value)) return findOption(OPTIONS_BY_KEY[key], value)
  const base = value.toLowerCase()
  return { id: base, label: 'Custom', base, ...CUSTOM_TONES[key](base) }
}

export function getDefaultAvatar(body = 'female') {
  return { ...DEFAULTS[body === 'male' ? 'male' : 'female'] }
}

// A full, valid avatar. Missing or unknown values fall back to the body's default.
export function normalizeAvatar(raw) {
  const value = raw && typeof raw === 'object' ? raw : {}
  const avatar = getDefaultAvatar(value.body)

  if (HAIR_STYLES[avatar.body].includes(value.hair)) avatar.hair = value.hair
  for (const [key, options] of Object.entries(OPTIONS_BY_KEY)) {
    if (findOption(options, value[key])) avatar[key] = value[key]
    else if (isHexColor(value[key])) avatar[key] = value[key].toLowerCase()
  }
  if (isHexColor(value.background)) avatar.background = value.background.toLowerCase()
  return avatar
}

export const DEFAULT_BACKGROUND = '#7555af'

export const BACKGROUND_PRESETS = [
  { id: '#7555af', label: 'Purple' },
  { id: '#3a5bd9', label: 'Blue' },
  { id: '#2f8f9d', label: 'Teal' },
  { id: '#2f8f4e', label: 'Green' },
  { id: '#ffd23f', label: 'Gold' },
  { id: '#ff9f1c', label: 'Orange' },
  { id: '#e04848', label: 'Red' },
  { id: '#ff8fb1', label: 'Pink' },
  { id: '#c3b8e6', label: 'Lilac' },
  { id: '#2a2152', label: 'Night' },
]

export function isHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

export function avatarBackground(raw) {
  return isHexColor(raw?.background) ? raw.background.toLowerCase() : DEFAULT_BACKGROUND
}

// Saved avatars always include a body, so {} means the player hasn't made one.
export function isAvatarSet(raw) {
  return Boolean(raw && typeof raw === 'object' && (raw.body === 'female' || raw.body === 'male'))
}

export function sameAvatar(a, b) {
  const left = normalizeAvatar(a)
  const right = normalizeAvatar(b)
  return Object.keys(left).every((key) => left[key] === right[key])
}

// Keeps the colours and the hairstyle's position, clamped to the new list's length.
export function switchBody(raw, body) {
  const avatar = normalizeAvatar(raw)
  const next = body === 'male' ? 'male' : 'female'
  if (next === avatar.body) return avatar
  const styles = HAIR_STYLES[next]
  const index = HAIR_STYLES[avatar.body].indexOf(avatar.hair)
  return { ...avatar, body: next, hair: styles[Math.min(Math.max(index, 0), styles.length - 1)] }
}

// step is +1 or -1; wraps at both ends.
export function cycleHair(raw, step) {
  const avatar = normalizeAvatar(raw)
  const styles = HAIR_STYLES[avatar.body]
  const index = styles.indexOf(avatar.hair)
  const nextIndex = (index + step + styles.length) % styles.length
  return { ...avatar, hair: styles[nextIndex] }
}

export function hairLabel(id) {
  const words = String(id).replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

// Keeps the body and picks everything else at random.
export function randomAvatar(raw, random = Math.random) {
  const avatar = normalizeAvatar(raw)
  const pick = (list) => list[Math.floor(random() * list.length) % list.length]
  const next = { ...avatar, hair: pick(HAIR_STYLES[avatar.body]) }
  for (const [key, options] of Object.entries(OPTIONS_BY_KEY)) {
    next[key] = pick(options).id
  }
  return next
}

// The fill for each data-tone in each layer. Tones not listed keep the colour
// drawn in the file (outlines, ground shadow, hair pin).
export function getLayerTones(raw) {
  const avatar = normalizeAvatar(raw)
  const hair = colorOption('hairColor', avatar.hairColor)
  const skin = colorOption('skin', avatar.skin)
  const shirt = colorOption('shirt', avatar.shirt)
  const pants = colorOption('pants', avatar.pants)
  const shoes = colorOption('shoes', avatar.shoes)

  return {
    skin: { base: skin.base, highlight: skin.highlight, shade: skin.shade, mouth: skin.features },
    eyes: { lash: skin.features },
    pants: { base: pants.base, boots: shoes.base },
    shirt: {
      base: shirt.base,
      shade: avatar.body === 'male' ? shirt.shadeMale : shirt.shadeFemale,
    },
    hair: { outline: hair.outline, base: hair.base, shade: hair.shade, highlight: hair.highlight },
  }
}

const RISES_ABOVE_HEAD = new Set(['head/angel-halo', 'head/demon-horns'])

export const risesAboveHead = (hat) => RISES_ABOVE_HEAD.has(hat)

// Swaps the fill of each <g data-tone="..." fill="#..."> found in tones.
export function recolorSvg(svg, tones) {
  if (!tones) return svg
  return svg.replace(/data-tone="([\w-]+)" fill="#[0-9a-fA-F]{3,8}"/g, (match, tone) =>
    Object.hasOwn(tones, tone) ? `data-tone="${tone}" fill="${tones[tone]}"` : match,
  )
}
