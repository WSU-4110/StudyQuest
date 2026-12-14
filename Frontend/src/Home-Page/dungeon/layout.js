// Positions in art pixels (one art pixel is 3 screen pixels). DungeonScene.jsx
// places the animated parts with these so they line up with the art.

export const STAGE = { width: 640, height: 160 }

// Where the back wall meets the floor.
export const FLOOR_Y = 118

// Vanishing point of the corridor and floor lines.
export const VANISH = { x: 320, y: 96 }

// `end` is the far door's size relative to the opening.
export const ARCH = { left: 284, right: 356, spring: 62, ring: 8, end: 0.26 }

// A torch's x and y are where the flame starts.
export const PILLARS = [
  { x: 170, width: 20 },
  { x: 450, width: 20 },
]
export const TORCHES = [
  { x: 180, y: 70 },
  { x: 460, y: 70 },
]

export const NICHES = [
  { x: 222, candle: 246, shelfSide: 'left' },
  { x: 390, candle: 395, shelfSide: 'right' },
]
export const NICHE_SIZE = { width: 28, top: 70, bottom: 108 }
export const CANDLES = NICHES.map((niche) => ({ x: niche.candle, y: 86 }))

export const BANNERS = [{ x: 128 }, { x: 494 }]

// Pinned to the header's edges, not placed in the scene, so they frame it at
// any width. `width` covers the pillar, cobweb and rubble.
export const FRONT_EDGE = { width: 44, pillar: 20 }

export const CHAINS = [
  { x: 262, length: 20 },
  { x: 378, length: 16 },
]
