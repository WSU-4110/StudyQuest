export const DEFAULT_FRAME = {
  key: 'plain',
  name: 'Purple (Legacy)',
  itemId: null,
  asset: 'frame/plain',
  free: true,
}

export const PROFILE_FRAMES = [
  DEFAULT_FRAME,
  {
    key: 'wood',
    name: 'Wooden',
    itemId: 'frame_wood',
    asset: 'frame/wood',
    free: false,
  },
  {
    key: 'gothic',
    name: 'Gothic',
    itemId: 'frame_gothic',
    asset: 'frame/gothic',
    free: false,
  },
  {
    key: 'royal',
    name: 'Royal',
    itemId: 'frame_royal',
    asset: 'frame/royal',
    free: false,
  },
  {
    key: 'noob',
    name: 'Noob',
    itemId: 'frame_noob',
    asset: 'frame/noob',
    free: false,
  },
  {
    key: 'celestial',
    name: 'Celestial',
    itemId: 'frame_celestial',
    asset: 'frame/celestial',
    free: false,
  },
  {
    key: 'sakura',
    name: 'Sakura',
    itemId: 'frame_sakura',
    asset: 'frame/sakura',
    free: false,
  },
  {
    key: 'sea',
    name: 'Deep Sea',
    itemId: 'frame_sea',
    asset: 'frame/sea',
    free: false,
  },
  {
    key: 'forest',
    name: 'Enchanted Forest',
    itemId: 'frame_forest',
    asset: 'frame/forest',
    free: false,
  },
  {
    key: 'frozen',
    name: 'Frozen',
    itemId: 'frame_frozen',
    asset: 'frame/frozen',
    free: false,
  },
  {
    key: 'apocalyptic',
    name: 'Apocalyptic',
    itemId: 'frame_apocalyptic',
    asset: 'frame/apocalyptic',
    free: false,
  },
  {
    key: 'omori',
    name: 'Daydream',
    itemId: 'frame_omori',
    asset: 'frame/omori',
    free: false,
  },
]

export function getFrameByAsset(asset) {
  return PROFILE_FRAMES.find((frame) => asset && frame.asset === asset) ?? DEFAULT_FRAME
}

export function frameClass(frame) {
  const rounded = frame.key === 'plain' ? ' px-round px-round--drop' : ''
  return `hall-frame hall-frame--${frame.key}${rounded}`
}
