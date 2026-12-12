// Fixed swatches from the avatar customization handoff. The app stores swatch
// NAMES (not colour codes), so shades can be tuned here later.

export const HAIR_COLORS = {
  brown:  { outline: '#3a2a30', base: '#7a4a2c', shade: '#55311d', highlight: '#a06a42' },
  black:  { outline: '#17121b', base: '#37313f', shade: '#27222e', highlight: '#5a5266' },
  blonde: { outline: '#4a2f24', base: '#dcab4e', shade: '#b27f31', highlight: '#f4d581' },
  ginger: { outline: '#3f2224', base: '#bc572b', shade: '#8a381b', highlight: '#e4844a' },
  silver: { outline: '#3b374a', base: '#b4b2c4', shade: '#86849a', highlight: '#e2e1ec' },
  pink:   { outline: '#46233a', base: '#d9699a', shade: '#a84472', highlight: '#f5a3c6' },
  blue:   { outline: '#1f2347', base: '#4a72c4', shade: '#324f90', highlight: '#7ea6ee' },
}

// eyes = colour for the lashes and the mouth (darker on the two darkest skins)
export const SKIN_COLORS = {
  fair:   { base: '#fcdfc5', highlight: '#fff0e2', shade: '#e7b795', eyes: '#3a2a30' },
  light:  { base: '#f6c8a2', highlight: '#ffdcc0', shade: '#dea07a', eyes: '#3a2a30' },
  tan:    { base: '#d5a57f', highlight: '#e6bc99', shade: '#b1815e', eyes: '#3a2a30' }, // proposed
  medium: { base: '#bd7f54', highlight: '#d2976c', shade: '#975b38', eyes: '#3a2a30' },
  brown:  { base: '#97603f', highlight: '#ad7552', shade: '#74432a', eyes: '#170c0f' },
  deep:   { base: '#7d4d36', highlight: '#935f46', shade: '#603827', eyes: '#170c0f' },
}

// The two bodies use the shade tone differently, so each swatch has one per body.
export const SHIRT_COLORS = {
  cream:    { base: '#fcebd0', shade: { female: '#c9b18d', male: '#c9b18d' } },
  teal:     { base: '#2f9a8a', shade: { female: '#237769', male: '#0e4b46' } },
  red:      { base: '#c4414b', shade: { female: '#9e323c', male: '#7e2230' } },
  orange:   { base: '#e07b3c', shade: { female: '#b8602b', male: '#9a4a1c' } },
  yellow:   { base: '#ebc23f', shade: { female: '#c59f2d', male: '#a9831f' } },
  green:    { base: '#5a9c4b', shade: { female: '#47803b', male: '#2f5f28' } },
  blue:     { base: '#4a72c4', shade: { female: '#3a5ba2', male: '#28407a' } },
  purple:   { base: '#8a5cc0', shade: { female: '#70499f', male: '#52337c' } },
  pink:     { base: '#d9699a', shade: { female: '#b35280', male: '#8f3763' } },
  charcoal: { base: '#55515f', shade: { female: '#44404e', male: '#2b2833' } },
}

export const PANTS_COLORS = {
  slate:    '#3a3e58',
  denim:    '#3b4a7a',
  black:    '#26242d',
  brown:    '#6e4a34',
  khaki:    '#a89468',
  olive:    '#5c6638',
  burgundy: '#6e2f3f',
  grey:     '#7a7d8c',
  teal:     '#2c6a6a',
  cream:    '#d8c8a6',
}

export const SHOE_COLORS = {
  cream: '#fcebd0',
  tan:   '#ae6a40',
  black: '#26242d',
  white: '#eef0f5',
  red:   '#c4414b',
  blue:  '#4a72c4',
}

// Arrow order. CHECK these against the file names in assets/avatar/hair.
export const HAIRSTYLES = {
  female: ['wavy', 'swept', 'straight', 'pin', 'curtain-bangs', 'layered',
           'wolf-cut', 'long-side-part', 'shoulder-length', 'bob'],
  male:   ['short', 'shaggy', 'curtains', 'mohawk', 'mullet', 'surfer',
           'messy', 'messy-long', 'messy-fringe', 'textured-crop'],
}

export const DEFAULT_AVATAR = {
  female: { body: 'female', hair: 'wavy',  hairColor: 'brown', skin: 'light',
            shirt: 'cream', pants: 'slate', shoes: 'cream' },
  male:   { body: 'male',   hair: 'short', hairColor: 'brown', skin: 'light',
            shirt: 'teal',  pants: 'denim', shoes: 'tan' },
}

const has = (table, key) => Object.prototype.hasOwnProperty.call(table, key)

// A missing or unknown value falls back to the default for that body.
export function normalizeAvatar(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  const body = input.body === 'male' ? 'male' : 'female'
  const d = DEFAULT_AVATAR[body]
  return {
    body,
    hair: HAIRSTYLES[body].includes(input.hair) ? input.hair : d.hair,
    hairColor: has(HAIR_COLORS, input.hairColor) ? input.hairColor : d.hairColor,
    skin: has(SKIN_COLORS, input.skin) ? input.skin : d.skin,
    shirt: has(SHIRT_COLORS, input.shirt) ? input.shirt : d.shirt,
    pants: has(PANTS_COLORS, input.pants) ? input.pants : d.pants,
    shoes: has(SHOE_COLORS, input.shoes) ? input.shoes : d.shoes,
  }
}

// CSS variables for one avatar; the PixelAvatar stylesheet reads these.
export function avatarCssVars(raw) {
  const a = normalizeAvatar(raw)
  const hair = HAIR_COLORS[a.hairColor]
  const skin = SKIN_COLORS[a.skin]
  const shirt = SHIRT_COLORS[a.shirt]
  return {
    '--hair-outline': hair.outline,
    '--hair-base': hair.base,
    '--hair-shade': hair.shade,
    '--hair-highlight': hair.highlight,
    '--skin-base': skin.base,
    '--skin-highlight': skin.highlight,
    '--skin-shade': skin.shade,
    '--skin-eyes': skin.eyes,
    '--shirt-base': shirt.base,
    '--shirt-shade': shirt.shade[a.body],
    '--pants-base': PANTS_COLORS[a.pants],
    '--shoes-base': SHOE_COLORS[a.shoes],
  }
}