// Splits a list into pages of `size` items. `page` starts at 0 and is
// kept inside the real range, so a list that shrinks never shows an
// empty page.
export function getPage(items, page, size = 4) {
  const list = Array.isArray(items) ? items : []
  const pageCount = Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(Math.max(0, Math.floor(page) || 0), pageCount - 1)

  return {
    items: list.slice(current * size, current * size + size),
    page: current,
    pageCount,
  }
}
