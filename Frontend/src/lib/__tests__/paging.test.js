import { describe, it, expect } from 'vitest'
import { getPage } from '../paging.js'

const ten = Array.from({ length: 10 }, (_, i) => i)

describe('getPage', () => {
  it('returns 4 items per page by default', () => {
    expect(getPage(ten, 0)).toEqual({ items: [0, 1, 2, 3], page: 0, pageCount: 3 })
    expect(getPage(ten, 1).items).toEqual([4, 5, 6, 7])
  })

  it('shows the leftovers on the last page', () => {
    expect(getPage(ten, 2).items).toEqual([8, 9])
  })

  it('keeps the page inside the range', () => {
    expect(getPage(ten, 9).page).toBe(2)
    expect(getPage(ten, -1).page).toBe(0)
  })

  it('treats an empty or missing list as one empty page', () => {
    expect(getPage([], 0)).toEqual({ items: [], page: 0, pageCount: 1 })
    expect(getPage(undefined, 3)).toEqual({ items: [], page: 0, pageCount: 1 })
  })
})
