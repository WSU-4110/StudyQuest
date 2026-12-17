import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const generateCardsFromFile = vi.fn()

vi.mock('../../lib/extractFile.js', () => ({ ACCEPT: '.pdf,.docx' }))
vi.mock('../../lib/generateQuestions.js', () => ({
  MAX_COUNT: 100,
  parseCount: (value) => Number(value) || null,
  generateCardsFromFile: (...args) => generateCardsFromFile(...args),
}))

import GenerateFromFile from '../GenerateFromFile.jsx'

const CARDS = [
  { question: 'What is a stack?', answer: 'Last in, first out' },
  { question: 'What is a queue?', answer: 'First in, first out' },
]

function chooseFile(name) {
  const file = new File(['notes'], name, { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('Study material file'), { target: { files: [file] } })
  return file
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('GenerateFromFile', () => {
  it('tells the player to click Create on a new set', async () => {
    generateCardsFromFile.mockResolvedValue({ title: 'Stacks', cards: CARDS })
    const onGenerated = vi.fn()
    render(<GenerateFromFile onGenerated={onGenerated} />)

    expect(screen.getByRole('heading', { name: 'Generate questions from a file' })).toBeTruthy()
    chooseFile('notes.pdf')
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))

    expect((await screen.findByRole('status')).textContent).toContain('then click Create.')
    expect(onGenerated).toHaveBeenCalledWith({ title: 'Stacks', cards: CARDS })
  })

  it('adds more questions to a set that is being edited', async () => {
    generateCardsFromFile.mockResolvedValue({ title: 'Stacks', cards: CARDS })
    const onGenerated = vi.fn()
    render(<GenerateFromFile editing onGenerated={onGenerated} />)

    expect(screen.getByRole('heading', { name: 'Add more questions from a file' })).toBeTruthy()
    const file = chooseFile('notes.docx')
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))

    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('Added 2 questions to the end of this set.')
    expect(status.textContent).toContain('then click Save changes.')
    expect(generateCardsFromFile.mock.calls[0][0]).toBe(file)
    expect(onGenerated).toHaveBeenCalledWith({ title: 'Stacks', cards: CARDS })
  })
})
