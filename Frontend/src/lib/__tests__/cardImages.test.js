import { describe, expect, it } from 'vitest'
import { cardImages, cleanImage, imageAlt, imageFields, imagesText } from '../cardImages.js'

const cropped = {
  path: 'u/crop.png',
  kind: 'code',
  text: 'for i in range(n):\n    total += i',
  source: { path: 'u/page.jpg', box: [100.4, 50, 300, 900], page: 2 },
}

describe('cardImages', () => {
  it('reads an old card with only imagePath as one picture', () => {
    expect(cardImages({ imagePath: 'u/a.jpg' })).toEqual([{ path: 'u/a.jpg' }])
    expect(cardImages({ question: 'No picture' })).toEqual([])
  })

  it('prefers the images list and keeps at most four valid pictures', () => {
    const images = [cropped, { path: '' }, { path: 'u/b.jpg' }, { path: 'u/c.jpg' }, { path: 'u/d.jpg' }, { path: 'u/e.jpg' }]
    expect(cardImages({ imagePath: 'u/old.jpg', images }).map((image) => image.path)).toEqual([
      'u/crop.png',
      'u/b.jpg',
      'u/c.jpg',
      'u/d.jpg',
    ])
  })
})

describe('cleanImage', () => {
  it('keeps known fields and rounds the crop box', () => {
    expect(cleanImage({ ...cropped, extra: 1 })).toEqual({
      ...cropped,
      source: { path: 'u/page.jpg', box: [100, 50, 300, 900], page: 2 },
    })
  })

  it('drops an unknown kind and a box that is out of range or upside down', () => {
    expect(cleanImage({ path: 'a.png', kind: 'selfie' })).toEqual({ path: 'a.png' })
    expect(cleanImage({ path: 'a.png', source: { path: 'p.jpg', box: [0, 0, 1200, 10] } })).toEqual({ path: 'a.png' })
    expect(cleanImage({ path: 'a.png', source: { path: 'p.jpg', box: [500, 0, 100, 10] } })).toEqual({ path: 'a.png' })
  })
})

describe('imageFields', () => {
  it('saves a plain single picture the old way', () => {
    expect(imageFields({ images: [{ path: 'u/a.jpg' }] })).toEqual({ imagePath: 'u/a.jpg' })
    expect(imageFields({})).toEqual({})
  })

  it('saves richer or several pictures as a list, without review notes', () => {
    expect(imageFields({ images: [{ ...cropped, review: 'Check it' }, { path: 'u/b.jpg' }] })).toEqual({
      imagePath: 'u/crop.png',
      images: [{ ...cropped, source: { ...cropped.source, box: [100, 50, 300, 900] } }, { path: 'u/b.jpg' }],
    })
  })
})

describe('picture text', () => {
  it('describes a picture for screen readers', () => {
    expect(imageAlt({ path: 'a.png' })).toBe('Picture for this question')
    expect(imageAlt({ path: 'a.png', kind: 'table' })).toBe('Table for this question')
    expect(imageAlt(cropped)).toBe('Code: for i in range(n): total += i')
  })

  it('joins the text of every picture for answer checking', () => {
    expect(imagesText({ images: [cropped, { path: 'b.png' }, { path: 'c.png', kind: 'equation', text: 'x^{2}' }] })).toBe(
      'Code:\nfor i in range(n):\n    total += i\n\nEquation:\nx^{2}',
    )
  })
})
