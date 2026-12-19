export const TITLE_COSMETICS = {
  'title/lightning': 'Crimson Quick',
  'title/shadow': 'Shadow',
  'title/bat': 'Dark Vigilante',
  'title/wood': 'Timberheart',
  'title/gothic': 'Gravekeeper',
  'title/royal': 'Monarch',
  'title/noob': 'Certified Noob',
  'title/celestial': 'Stargazer',
  'title/sakura': 'Petal Dancer',
  'title/sea': 'Tidecaller',
  'title/forest': 'Grovekeeper',
  'title/frozen': 'Frostbound',
  'title/apocalyptic': 'Wastelander',
  'title/omori': 'Daydreamer',
  'title/founder': 'Founder',
}

export function cosmeticTitle(asset) {
  return TITLE_COSMETICS[asset] ?? null
}

export function shownTitle(title, equipped) {
  return cosmeticTitle(equipped?.title) ?? title
}
