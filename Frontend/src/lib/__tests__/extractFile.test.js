import { describe, expect, it } from 'vitest'
import { pageText, toBase64 } from '../extractFile.js'

const piece = (str, x, y, { width = str.length * 6, height = 12, eol = false } = {}) => ({
  str,
  transform: [height, 0, 0, height, x, y],
  width,
  height,
  hasEOL: eol,
})
const lineBreak = (x, y) => piece('', x, y, { width: 0, height: 0, eol: true })

describe('pageText', () => {
  it('keeps a question and each lettered choice on its own line', () => {
    const text = pageText([
      piece('1. What is the time complexity of binary search?', 72, 742, { eol: true }),
      piece('A. O(n)', 90, 726, { eol: true }),
      piece('B. O(log n)', 90, 710, { eol: true }),
      piece('Answer: B', 72, 694, { eol: true }),
      piece('2. Which sort is stable?', 72, 664, { eol: true }),
    ])

    expect(text).toBe(
      [
        '1. What is the time complexity of binary search?',
        'A. O(n)',
        'B. O(log n)',
        'Answer: B',
        '',
        '2. Which sort is stable?',
      ].join('\n'),
    )
  })

  it('breaks lines by position when pieces have no line-end marks', () => {
    expect(
      pageText([piece('Question one?', 72, 700), piece('A. Yes', 90, 684), piece('B. No', 90, 668)]),
    ).toBe('Question one?\nA. Yes\nB. No')
  })

  it('follows empty line-end pieces', () => {
    expect(
      pageText([
        piece('Title', 72, 770, { height: 16 }),
        lineBreak(72, 742),
        piece('First line', 72, 742),
      ]),
    ).toBe('Title\nFirst line')
  })

  it('joins pieces of one line, spacing them only where there is a gap', () => {
    expect(
      pageText([
        piece('Bin', 72, 700, { width: 18 }),
        piece('ary search', 90, 700, { width: 60 }),
        piece('halves', 154, 700, { width: 36 }),
      ]),
    ).toBe('Binary search halves')
  })

  it('keeps choices laid out side by side apart', () => {
    expect(
      pageText([
        piece('A. 3', 90, 600, { width: 24 }),
        piece('B. 4', 180, 600, { width: 24 }),
        piece('C. 5', 270, 600, { width: 24 }),
      ]),
    ).toBe('A. 3   B. 4   C. 5')
  })

  it('keeps choices apart when pdf.js fills the gap with one wide space', () => {
    expect(
      pageText([
        piece('A. 3', 90, 506, { width: 21 }),
        piece(' ', 111, 506, { width: 69, height: 0 }),
        piece('B. 4', 180, 506, { width: 21, eol: true }),
      ]),
    ).toBe('A. 3   B. 4')
  })

  it('keeps a raised exponent on its line', () => {
    expect(
      pageText([
        piece('A = πr', 72, 500, { width: 36 }),
        piece('2', 108, 504, { width: 5, height: 8 }),
      ]),
    ).toBe('A = πr2')
  })

  it('skips pieces that carry no text', () => {
    expect(pageText([{ type: 'beginMarkedContent' }, piece('Only line', 72, 700)])).toBe(
      'Only line',
    )
  })
})

describe('toBase64', () => {
  it('encodes bytes, including files larger than one chunk', () => {
    expect(toBase64(new TextEncoder().encode('%PDF-1.7').buffer)).toBe('JVBERi0xLjc=')
    const big = new Uint8Array(70_000).map((_, i) => i % 256)
    expect(atob(toBase64(big.buffer)).length).toBe(70_000)
  })
})
