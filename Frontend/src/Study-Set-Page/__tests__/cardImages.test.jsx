import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../../lib/questionImages.js', () => ({
  QUESTION_IMAGE_ACCEPT: 'image/png',
  questionImageUrl: (path) => (path ? `https://cdn.test/${path}` : null),
  uploadQuestionImage: vi.fn(async () => 'u/new.jpg'),
  uploadImageBlob: vi.fn(),
}))

import { uploadQuestionImage } from '../../lib/questionImages.js'
import CardImages from '../CardImages.jsx'
import QuestionImages from '../../components/QuestionImages.jsx'
import { toQuestions } from '../../Game-Page/gameEngine.js'

afterEach(cleanup)

const code = {
  path: 'u/code.png',
  kind: 'code',
  text: 'print(1)',
  source: { path: 'u/page.jpg', box: [100, 100, 300, 900], page: 3 },
}
const table = { path: 'u/table.png', kind: 'table', review: 'This picture covers almost the whole page. Adjust the crop.' }

function renderEditor(card) {
  let current = { id: 'c1', question: 'Q', ...card }
  const onUpdate = vi.fn((change) => {
    current = { ...current, ...change(current) }
  })
  const view = render(<CardImages card={current} userId="user-1" onUpdate={onUpdate} />)
  return { onUpdate, view, latest: () => current }
}

describe('CardImages', () => {
  it('keeps the single-picture buttons for an ordinary picture', () => {
    renderEditor({ imagePath: 'u/old.jpg' })
    expect(screen.getByRole('button', { name: 'Change picture' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove picture' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add another picture' })).toBeTruthy()
  })

  it('shows each cropped picture with where it came from and any warning', () => {
    renderEditor({ images: [code, table] })
    expect(screen.getByText('Code cropped from page 3')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Code: print(1)' })).toBeTruthy()
    expect(screen.getByText(table.review)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Adjust crop of picture 2' })).toBeTruthy()
  })

  it('removes one picture of several', () => {
    const { latest } = renderEditor({ images: [code, table] })
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture 1' }))
    expect(latest().images.map((image) => image.path)).toEqual(['u/table.png'])
  })

  it('replaces a picture with an uploaded file', async () => {
    const { latest } = renderEditor({ images: [code, table] })
    fireEvent.click(screen.getByRole('button', { name: 'Replace picture 1' }))
    fireEvent.change(screen.getByTestId('image-input-c1'), {
      target: { files: [new File(['x'], 'shot.png', { type: 'image/png' })] },
    })
    await waitFor(() => expect(latest().imageUploading).toBe(false))
    expect(uploadQuestionImage).toHaveBeenCalledWith(expect.any(File), 'user-1')
    expect(latest().images.map((image) => image.path)).toEqual(['u/new.jpg', 'u/table.png'])
  })

  it('stops offering more pictures at four', () => {
    renderEditor({ images: [code, table, { path: 'a.png' }, { path: 'b.png' }] })
    expect(screen.queryByRole('button', { name: /Add/ })).toBeNull()
  })

  it('explains a picture that could not be cut out', () => {
    const { latest } = renderEditor({
      missingVisuals: [{ page: 2, kind: 'diagram', reason: 'The detected area was blank.' }],
    })
    expect(screen.getByText(/needs the diagram from page 2/).textContent).toContain('The detected area was blank.')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(latest().missingVisuals).toEqual([])
  })

  it('opens the crop dialog on the page the picture came from', () => {
    renderEditor({ images: [code] })
    fireEvent.click(screen.getByRole('button', { name: 'Adjust crop' }))
    const dialog = screen.getByRole('dialog', { name: 'Adjust the crop of the picture' })
    expect(dialog.querySelector('img').getAttribute('src')).toBe('https://cdn.test/u/page.jpg')
    const box = dialog.querySelector('.crop-box')
    expect(box.style.top).toBe('10%')
    expect(box.style.width).toBe('80%')

    const area = screen.getByRole('application', { name: 'Crop area' })
    fireEvent.keyDown(area, { key: 'ArrowDown' })
    expect(box.style.top).toBe('11%')
    fireEvent.keyDown(area, { key: 'ArrowRight', shiftKey: true })
    expect(box.style.width).toBe('81%')
    fireEvent.click(screen.getByRole('button', { name: 'Whole page' }))
    expect(box.style.height).toBe('100%')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('showing pictures', () => {
  it('shows every picture with its text as the description', () => {
    render(<QuestionImages item={{ images: [code, { path: 'u/b.jpg' }] }} />)
    expect(screen.getAllByRole('img').map((img) => img.getAttribute('alt'))).toEqual([
      'Code: print(1)',
      'Picture for this question',
    ])
  })

  it('shows an old single picture as before', () => {
    const { container } = render(<QuestionImages item={{ imagePath: 'u/old.jpg' }} className="extra" />)
    expect(container.querySelector('img.question-image.extra').getAttribute('src')).toBe('https://cdn.test/u/old.jpg')
  })

  it('passes pictures through to game questions', () => {
    const [question] = toQuestions([{ type: 'short_answer', question: 'Q', answer: 'A', images: [code] }])
    expect(question.images).toEqual([code])
    expect(question.imagePath).toBe('u/code.png')
  })
})
