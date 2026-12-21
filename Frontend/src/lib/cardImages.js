export const MAX_CARD_IMAGES = 4
export const MAX_IMAGE_TEXT = 4000

export const VISUAL_KINDS = {
  code: 'Code',
  pseudocode: 'Pseudocode',
  graph: 'Graph',
  diagram: 'Diagram',
  tree: 'Tree',
  network: 'Network graph',
  equation: 'Equation',
  table: 'Table',
  matrix: 'Matrix',
  circuit: 'Circuit diagram',
  state_machine: 'State machine',
  illustration: 'Scientific illustration',
  figure: 'Figure',
}

const isPath = (value) => typeof value === 'string' && value.trim() !== '' && value.length <= 300

function isBox(box) {
  return (
    Array.isArray(box) &&
    box.length === 4 &&
    box.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1000) &&
    box[0] < box[2] &&
    box[1] < box[3]
  )
}

export function cleanImage(image) {
  if (!image || !isPath(image.path)) return null
  const cleaned = { path: image.path.trim() }
  if (image.kind in VISUAL_KINDS) cleaned.kind = image.kind
  if (typeof image.text === 'string' && image.text.trim()) {
    cleaned.text = image.text.trim().slice(0, MAX_IMAGE_TEXT)
  }
  if (image.source && isPath(image.source.path) && isBox(image.source.box)) {
    cleaned.source = {
      path: image.source.path.trim(),
      box: image.source.box.map((n) => Math.round(n)),
      ...(Number.isInteger(image.source.page) && image.source.page > 0
        ? { page: image.source.page }
        : {}),
    }
  }
  if (typeof image.review === 'string' && image.review) cleaned.review = image.review
  return cleaned
}

function savedImage(image) {
  const saved = { ...image }
  delete saved.review
  return saved
}

export function cardImages(card) {
  if (Array.isArray(card?.images) && card.images.length > 0) {
    return card.images.map(cleanImage).filter(Boolean).slice(0, MAX_CARD_IMAGES)
  }
  return isPath(card?.imagePath) ? [{ path: card.imagePath.trim() }] : []
}

export function imageFields(card) {
  const images = cardImages(card).map(savedImage)
  if (images.length === 0) return {}
  const plain = images.length === 1 && Object.keys(images[0]).length === 1
  return plain ? { imagePath: images[0].path } : { imagePath: images[0].path, images }
}

export function imageAlt(image) {
  const label = VISUAL_KINDS[image?.kind] ?? 'Picture'
  if (!image?.text) return `${label} for this question`
  const text = image.text.replace(/\s+/g, ' ').trim()
  return `${label}: ${text.length > 600 ? `${text.slice(0, 600)}…` : text}`
}

export function imagesText(card) {
  return cardImages(card)
    .filter((image) => image.text)
    .map((image) => `${VISUAL_KINDS[image.kind] ?? 'Picture'}:\n${image.text}`)
    .join('\n\n')
}
