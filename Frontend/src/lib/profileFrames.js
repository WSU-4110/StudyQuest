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
