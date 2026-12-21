import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { attachVisuals, boxToRect, checkCrop, inkRatio, rectToBox, trimToWhitespace } from '../visualCrops.js'

function pixels(width, height, paint = () => 255) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = paint(x, y)
      data.set([value, value, value, 255], (y * width + x) * 4)
    }
  }
  return { data, width, height }
}

describe('boxToRect', () => {
  it('turns a 0–1000 box into page pixels with padding', () => {
    expect(boxToRect([100, 200, 300, 800], 1000, 2000)).toEqual({ x: 180, y: 160, width: 640, height: 480 })
  })

  it('keeps padding inside the page', () => {
    expect(boxToRect([0, 0, 1000, 1000], 500, 400)).toEqual({ x: 0, y: 0, width: 500, height: 400 })
  })

  it('crops exactly with no padding, and converts back', () => {
    const rect = boxToRect([250, 100, 500, 900], 800, 1200, 0)
    expect(rect).toEqual({ x: 80, y: 300, width: 640, height: 300 })
    expect(rectToBox(rect, 800, 1200)).toEqual([250, 100, 500, 900])
  })
})

describe('inkRatio', () => {
  it('is zero for a blank area and counts dark marks on white', () => {
    expect(inkRatio(pixels(50, 50))).toBe(0)
    expect(inkRatio(pixels(50, 50, (x) => (x < 10 ? 0 : 255)))).toBeCloseTo(0.2, 2)
  })

  it('counts light text on a dark screenshot too', () => {
    expect(inkRatio(pixels(50, 50, (x, y) => (y === 25 && x > 5 && x < 45 ? 240 : 20)))).toBeGreaterThan(0.01)
  })
})

describe('checkCrop', () => {
  const page = { pageWidth: 1000, pageHeight: 1400 }

  it('accepts an ordinary crop', () => {
    expect(checkCrop({ ...page, rect: { x: 0, y: 0, width: 600, height: 300 }, ink: 0.1 })).toEqual({ ok: true })
  })

  it('rejects crops that are tiny or blank', () => {
    expect(checkCrop({ ...page, rect: { x: 0, y: 0, width: 20, height: 300 }, ink: 0.1 }).ok).toBe(false)
    expect(checkCrop({ ...page, rect: { x: 0, y: 0, width: 600, height: 300 }, ink: 0 }).ok).toBe(false)
  })

  it('asks for a check when the crop is nearly the whole page', () => {
    expect(checkCrop({ ...page, rect: { x: 0, y: 0, width: 1000, height: 1350 }, ink: 0.2 })).toMatchObject({
      ok: true,
      review: expect.stringContaining('whole page'),
    })
  })
})

describe('attachVisuals', () => {
  let paint
  const makePage = () => Object.assign(document.createElement('canvas'), { width: 1000, height: 1400 })
  const source = { pageCount: 2, page: vi.fn(async () => makePage()) }

  beforeEach(() => {
    paint = () => 0
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
      const canvas = this
      return {
        fillRect() {},
        drawImage() {},
        getImageData: (left = 0, top = 0, width = canvas.width, height = canvas.height) =>
          pixels(width, height, (x, y) => paint(left + x, top + y)),
      }
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (done, type) {
      done(new Blob(['x'], { type }))
    })
  })
  afterEach(() => vi.restoreAllMocks())

  const visual = (fields) => ({ page: 1, box: [100, 100, 300, 900], kind: 'code', text: 'print(1)', ...fields })

  it('leaves cards without visuals alone', async () => {
    const cards = [{ type: 'short_answer', question: 'Q?', answer: 'A', visuals: [] }]
    expect(await attachVisuals(cards, { source, upload: vi.fn() })).toEqual([
      { type: 'short_answer', question: 'Q?', answer: 'A' },
    ])
  })

  it('crops, uploads and attaches each picture with its page', async () => {
    paint = (x, y) => (x % 7 === 0 && y % 5 === 0 ? 0 : 255)
    let n = 0
    const upload = vi.fn(async (blob) => `u/${++n}.${blob.type === 'image/png' ? 'png' : 'jpg'}`)
    const cards = [
      { type: 'short_answer', question: 'What does the code shown print?', answer: '1', visuals: [visual()] },
      { type: 'short_answer', question: 'Read both tables.', answer: '2', visuals: [visual({ kind: 'table', text: '' }), visual({ page: 2 })] },
    ]

    const [first, second] = await attachVisuals(cards, { source, upload })

    expect(first).toEqual({
      type: 'short_answer',
      question: 'What does the code shown print?',
      answer: '1',
      images: [{ path: 'u/1.png', kind: 'code', text: 'print(1)', source: { path: 'u/2.jpg', box: [80, 80, 320, 920], page: 1 } }],
      imagePath: 'u/1.png',
    })
    expect(second.images.map((image) => [image.kind, image.source.path])).toEqual([
      ['table', 'u/2.jpg'],
      ['code', 'u/5.jpg'],
    ])
    expect(second.images[0].text).toBeUndefined()
    expect(upload).toHaveBeenCalledTimes(5)
  })

  it('reports pictures it could not cut out instead of attaching them', async () => {
    paint = () => 255
    const upload = vi.fn()
    const [card] = await attachVisuals(
      [{ type: 'true_false', question: 'Is it a tree?', answer: true, visuals: [visual(), visual({ page: 9 })] }],
      { source, upload },
    )
    expect(card.images).toBeUndefined()
    expect(card.missingVisuals).toEqual([
      { page: 1, kind: 'code', reason: 'The detected area was blank.' },
      { page: 9, kind: 'code', reason: 'The page could not be found in your file.' },
    ])
    expect(upload).not.toHaveBeenCalled()
  })

  it('keeps the question when an upload fails', async () => {
    paint = (x) => (x % 3 === 0 ? 0 : 255)
    const [card] = await attachVisuals(
      [{ type: 'short_answer', question: 'Q?', answer: 'A', visuals: [visual()] }],
      { source, upload: vi.fn().mockRejectedValue(new Error('offline')) },
    )
    expect(card.missingVisuals[0].reason).toBe('The picture could not be cropped or uploaded.')
  })
})

describe('trimToWhitespace', () => {
  const page = (paint) => ({
    getImageData: (left, top, width, height) => pixels(width, height, (x, y) => paint(left + x, top + y)),
  })

  it('moves an edge that cuts through a line of text back to the gap', () => {
    const lineAbove = (x, y) => (y >= 100 && y <= 110) || (y >= 150 && y <= 300 && x >= 60 && x <= 240) ? 0 : 255
    const box = { x: 60, y: 150, width: 181, height: 151 }
    expect(trimToWhitespace(page(lineAbove), { x: 40, y: 105, width: 221, height: 216 }, box)).toEqual({
      x: 40,
      y: 111,
      width: 221,
      height: 216 - 6,
    })
  })

  it('keeps padding that only covers blank space', () => {
    const content = (x, y) => (y >= 150 && y <= 300 && x >= 60 && x <= 240 ? 0 : 255)
    const padded = { x: 40, y: 130, width: 221, height: 191 }
    expect(trimToWhitespace(page(content), padded, { x: 60, y: 150, width: 181, height: 151 })).toEqual(padded)
  })

  it('falls back to the detected box when there is no gap', () => {
    const dotted = (x, y) => ((x + y) % 2 ? 0 : 255)
    const box = { x: 60, y: 150, width: 181, height: 151 }
    expect(trimToWhitespace(page(dotted), { x: 40, y: 130, width: 221, height: 191 }, box)).toEqual(box)
  })
})
