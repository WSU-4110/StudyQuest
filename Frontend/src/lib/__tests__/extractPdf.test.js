import { describe, expect, it, vi } from 'vitest'

const pdfState = { numPages: 1 }

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: pdfState.numPages,
      getPage: async () => ({
        getTextContent: async () => ({
          items: [{ str: 'Solve x2 + 3x = 0 for every real x, then check each root in the original equation.', transform: [12, 0, 0, 12, 72, 700], width: 300, height: 12 }],
        }),
      }),
    }),
  }),
}))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: 'worker.js' }))

import { MAX_NATIVE_PDF_BYTES, MAX_NATIVE_PDF_PAGES, extractFromFile } from '../extractFile.js'

const pdfFile = (bytes) => new File([bytes], 'notes.pdf', { type: 'application/pdf' })

describe('extractFromFile with a PDF', () => {
  it('keeps the original file for Gemini to read, with the text as a fallback', async () => {
    pdfState.numPages = 1
    const result = await extractFromFile(pdfFile('%PDF-1.7'))
    expect(result.kind).toBe('text')
    expect(result.text).toContain('Solve x2 + 3x = 0')
    expect(result.pdf).toEqual({ mimeType: 'application/pdf', data: 'JVBERi0xLjc=' })
  })

  it('sends only the text for a PDF with too many pages', async () => {
    pdfState.numPages = MAX_NATIVE_PDF_PAGES + 1
    const result = await extractFromFile(pdfFile('%PDF-1.7'))
    expect(result.pdf).toBeUndefined()
  })

  it('sends only the text for a large PDF', async () => {
    pdfState.numPages = 1
    const result = await extractFromFile(pdfFile(new Uint8Array(MAX_NATIVE_PDF_BYTES + 1)))
    expect(result.pdf).toBeUndefined()
  })
})
