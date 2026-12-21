import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const addStudySet = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => vi.fn(),
}))
vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: 'user-1' } } }),
}))
vi.mock('../StudySetContext.jsx', () => ({
  useStudySets: () => ({
    addStudySet,
    updateStudySet: vi.fn(),
    getStudySet: () => null,
    isOwnStudySet: () => false,
    isPersisted: true,
    loading: false,
    error: '',
  }),
}))
vi.mock('../../lib/questionImages.js', () => ({
  QUESTION_IMAGE_ACCEPT: 'image/png',
  questionImageUrl: (path) => `https://cdn.test/${path}`,
  uploadQuestionImage: vi.fn(),
  uploadImageBlob: vi.fn(),
}))

const generated = [
  {
    type: 'short_answer',
    question: 'What does the code shown print?',
    answer: '3',
    images: [
      {
        path: 'u/crop.png',
        kind: 'code',
        text: 'print(1 + 2)',
        source: { path: 'u/page.jpg', box: [80, 80, 320, 920], page: 1 },
        review: 'This picture covers almost the whole page. Adjust the crop.',
      },
    ],
    imagePath: 'u/crop.png',
  },
  {
    type: 'true_false',
    question: 'The tree shown is balanced.',
    answer: true,
    missingVisuals: [{ page: 2, kind: 'tree', reason: 'The detected area was blank.' }],
  },
]

vi.mock('../GenerateFromFile.jsx', () => ({
  default: ({ onGenerated }) => (
    <button type="button" onClick={() => onGenerated({ title: 'Loops', cards: generated })}>
      Fake generate
    </button>
  ),
}))

import CreateStudySetPage from '../CreateStudySetPage.jsx'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('generated pictures in the editor', () => {
  it('shows cropped pictures and notes, then saves the pictures without the notes', () => {
    render(
      <MemoryRouter>
        <CreateStudySetPage />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fake generate' }))

    expect(screen.getByRole('img', { name: 'Code: print(1 + 2)' })).toBeTruthy()
    expect(screen.getByText(/covers almost the whole page/)).toBeTruthy()
    expect(screen.getByText(/needs the tree from page 2/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    const [saved] = addStudySet.mock.calls[0]
    expect(saved.title).toBe('Loops')
    expect(saved.cards[0]).toEqual({
      type: 'short_answer',
      question: 'What does the code shown print?',
      answer: '3',
      imagePath: 'u/crop.png',
      images: [
        {
          path: 'u/crop.png',
          kind: 'code',
          text: 'print(1 + 2)',
          source: { path: 'u/page.jpg', box: [80, 80, 320, 920], page: 1 },
        },
      ],
    })
    expect(saved.cards[1]).toEqual({ type: 'true_false', question: 'The tree shown is balanced.', answer: true })
  })
})
