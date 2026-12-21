import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabase } from '../supabaseClient.js'
import {
  cloneStudySet,
  deleteStudySet,
  discoverRowToSummary,
  discoverStudySets,
  fetchStudySet,
  formatCount,
  formatTags,
  getStudySetPreview,
  isStudySetId,
  loadMyStudySets,
  parseTags,
  questionRowToCard,
  rowToStudySet,
  saveStudySet,
  toSaveParams,
  visibilityLabel,
} from '../studySets.js'

// Mock Supabase so no test touches the live database.
vi.mock('../supabaseClient.js', () => ({
  supabase: {
    rpc: vi.fn(),
    from: vi.fn(),
  },
}))

const SET_ID = '11111111-1111-4111-8111-111111111111'
const OWNER_ID = 'aaaaaaaa-0000-4000-8000-000000000001'

const setRow = {
  id: SET_ID,
  owner_id: OWNER_ID,
  title: 'Biology Cells',
  subject: 'Biology',
  tags: ['cells', 'AP Bio'],
  visibility: 'public',
  play_count: 7,
  cloned_from: null,
  created_at: '2026-11-01T10:00:00+00:00',
  updated_at: null,
  // Out of order on purpose: cards must come back sorted by position.
  study_questions: [
    {
      position: 2,
      type: 'true_false',
      question: 'Cells exist',
      answer: true,
      options: null,
      correct_indexes: null,
    },
    {
      position: 0,
      type: 'short_answer',
      question: 'Powerhouse?',
      answer: 'Mitochondria',
      options: null,
      correct_indexes: null,
    },
    {
      position: 1,
      type: 'multiple_choice',
      question: 'Pick the organelles',
      answer: null,
      options: ['Nucleus', 'Wall', 'Ribosome'],
      correct_indexes: [0, 2],
    },
  ],
}

// Builds a chainable stand-in for supabase.from(...).select(...).eq(...)...
function queryResult(result) {
  const chain = {}
  for (const method of ['select', 'eq', 'order', 'delete']) {
    chain[method] = vi.fn(() => chain)
  }
  chain.maybeSingle = vi.fn(() => Promise.resolve(result))
  chain.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject)
  return chain
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('parseTags', () => {
  it('splits on commas, trims and drops blanks', () => {
    expect(parseTags(' cells, AP Bio ,, ')).toEqual(['cells', 'AP Bio'])
  })

  it('drops repeats ignoring case and keeps the first spelling', () => {
    expect(parseTags('calc, CALC, Calc, limits')).toEqual(['calc', 'limits'])
  })

  it('keeps at most 10 tags of 40 characters', () => {
    const tags = parseTags(Array.from({ length: 15 }, (_, i) => `t${i}`))
    expect(tags).toHaveLength(10)
    expect(parseTags(['x'.repeat(60)])[0]).toHaveLength(40)
  })

  it('accepts an array and round-trips through formatTags', () => {
    expect(parseTags(formatTags(['a', 'b c']))).toEqual(['a', 'b c'])
    expect(parseTags(undefined)).toEqual([])
  })
})

describe('questionRowToCard', () => {
  it('maps each question type to the card shape the games use', () => {
    expect(questionRowToCard(setRow.study_questions[1])).toEqual({
      type: 'short_answer',
      question: 'Powerhouse?',
      answer: 'Mitochondria',
    })
    expect(questionRowToCard(setRow.study_questions[2])).toEqual({
      type: 'multiple_choice',
      question: 'Pick the organelles',
      options: ['Nucleus', 'Wall', 'Ribosome'],
      correctIndexes: [0, 2],
    })
    expect(questionRowToCard(setRow.study_questions[0])).toEqual({
      type: 'true_false',
      question: 'Cells exist',
      answer: true,
    })
  })
})

describe('question pictures', () => {
  const pictured = {
    ...setRow.study_questions[1],
    image_path: `${OWNER_ID}/pic.jpg`,
  }

  it('adds imagePath only to cards that have a picture', () => {
    expect(questionRowToCard(pictured).imagePath).toBe(`${OWNER_ID}/pic.jpg`)
    expect(questionRowToCard(setRow.study_questions[1])).not.toHaveProperty('imagePath')
  })

  it('sends imagePath back when saving', () => {
    const params = toSaveParams({
      id: SET_ID,
      title: 'T',
      cards: [questionRowToCard(pictured), questionRowToCard(setRow.study_questions[2])],
    })
    expect(params.p_cards[0].imagePath).toBe(`${OWNER_ID}/pic.jpg`)
    expect(params.p_cards[1]).not.toHaveProperty('imagePath')
  })
})

describe('rowToStudySet', () => {
  it('keeps the old set shape and adds the discovery fields', () => {
    const set = rowToStudySet(setRow)
    expect(set).toMatchObject({
      id: SET_ID,
      ownerId: OWNER_ID,
      title: 'Biology Cells',
      subject: 'Biology',
      tags: ['cells', 'AP Bio'],
      visibility: 'public',
      playCount: 7,
      createdAt: '2026-11-01T10:00:00+00:00',
    })
    expect(set.cards.map((card) => card.question)).toEqual([
      'Powerhouse?',
      'Pick the organelles',
      'Cells exist',
    ])
    expect(set).not.toHaveProperty('updatedAt')
  })

  it('falls back to private for an unknown visibility', () => {
    expect(rowToStudySet({ ...setRow, visibility: 'everyone' }).visibility).toBe(
      'private',
    )
  })
})

describe('toSaveParams', () => {
  it('turns a set back into save_study_set arguments', () => {
    const set = rowToStudySet(setRow)
    const params = toSaveParams({ ...set, subject: '  ', tags: ['a', 'A'] })
    expect(params).toEqual({
      p_id: SET_ID,
      p_title: 'Biology Cells',
      p_subject: null,
      p_tags: ['a'],
      p_visibility: 'public',
      p_cards: set.cards,
      p_created_at: '2026-11-01T10:00:00+00:00',
    })
  })

  it('defaults to private and an empty card list', () => {
    const params = toSaveParams({ id: SET_ID, title: ' Test ' })
    expect(params.p_visibility).toBe('private')
    expect(params.p_cards).toEqual([])
    expect(params.p_title).toBe('Test')
  })
})

describe('small helpers', () => {
  it('checks set ids', () => {
    expect(isStudySetId(SET_ID)).toBe(true)
    expect(isStudySetId('not-a-set')).toBe(false)
    expect(isStudySetId(undefined)).toBe(false)
  })

  it('labels visibility and counts', () => {
    expect(visibilityLabel('friends')).toBe('Friends')
    expect(visibilityLabel(undefined)).toBe('Private')
    expect(formatCount(1, 'play')).toBe('1 play')
    expect(formatCount(3, 'question')).toBe('3 questions')
  })

  it('maps a discover row', () => {
    expect(
      discoverRowToSummary({
        id: SET_ID,
        title: 'Biology Cells',
        subject: null,
        tags: null,
        creator: 'alice_1',
        question_count: 3,
        play_count: 7,
        created_at: 'now',
      }),
    ).toEqual({
      id: SET_ID,
      title: 'Biology Cells',
      subject: '',
      tags: [],
      creator: 'alice_1',
      questionCount: 3,
      playCount: 7,
      createdAt: 'now',
    })
  })
})

describe('database calls', () => {
  it('loads your own sets newest first', async () => {
    const chain = queryResult({ data: [setRow], error: null })
    supabase.from.mockReturnValue(chain)

    const sets = await loadMyStudySets(OWNER_ID)

    expect(supabase.from).toHaveBeenCalledWith('study_sets')
    expect(chain.eq).toHaveBeenCalledWith('owner_id', OWNER_ID)
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(sets).toHaveLength(1)
    expect(sets[0].cards).toHaveLength(3)
  })

  it('surfaces load errors', async () => {
    supabase.from.mockReturnValue(
      queryResult({ data: null, error: { message: 'boom' } }),
    )
    await expect(loadMyStudySets(OWNER_ID)).rejects.toThrow('boom')
  })

  it('does not query for an id that is not a set id', async () => {
    expect(await fetchStudySet('abc')).toBeNull()
    expect(await getStudySetPreview('abc')).toBeNull()
    expect(supabase.from).not.toHaveBeenCalled()
    expect(supabase.rpc).not.toHaveBeenCalled()
  })

  it('fetches one visible set, or null when hidden', async () => {
    supabase.from.mockReturnValue(queryResult({ data: setRow, error: null }))
    expect((await fetchStudySet(SET_ID)).title).toBe('Biology Cells')

    supabase.from.mockReturnValue(queryResult({ data: null, error: null }))
    expect(await fetchStudySet(SET_ID)).toBeNull()
  })

  it('saves through save_study_set', async () => {
    supabase.rpc.mockResolvedValue({ data: SET_ID, error: null })
    const set = rowToStudySet(setRow)

    await saveStudySet(set)

    expect(supabase.rpc).toHaveBeenCalledWith('save_study_set', toSaveParams(set))
  })

  it('reports a save the database refused', async () => {
    supabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'You can only edit your own study sets.' },
    })
    await expect(saveStudySet(rowToStudySet(setRow))).rejects.toThrow(
      'You can only edit your own study sets.',
    )
  })

  it('treats a delete that removed nothing as a failure', async () => {
    supabase.from.mockReturnValue(queryResult({ data: [], error: null }))
    await expect(deleteStudySet(SET_ID)).rejects.toThrow('Could not delete')

    supabase.from.mockReturnValue(queryResult({ data: [{ id: SET_ID }], error: null }))
    await expect(deleteStudySet(SET_ID)).resolves.toBeUndefined()
  })

  it('clones and returns the new id', async () => {
    supabase.rpc.mockResolvedValue({ data: 'new-id', error: null })
    await expect(cloneStudySet(SET_ID)).resolves.toBe('new-id')
    expect(supabase.rpc).toHaveBeenCalledWith('clone_study_set', { p_id: SET_ID })
  })

  it('searches public sets with a cleaned query and a known sort', async () => {
    supabase.rpc.mockResolvedValue({
      data: [{ id: SET_ID, title: 'Biology Cells', creator: 'alice_1' }],
      error: null,
    })

    const results = await discoverStudySets({ query: '  bio ', sort: 'random' })

    expect(supabase.rpc).toHaveBeenCalledWith('discover_study_sets', {
      p_query: 'bio',
      p_sort: 'newest',
      p_limit: 24,
      p_offset: 0,
    })
    expect(results[0]).toMatchObject({ title: 'Biology Cells', creator: 'alice_1' })
  })

  it('reads a preview, including whether you own it', async () => {
    supabase.rpc.mockResolvedValue({
      data: [
        {
          id: SET_ID,
          title: 'Biology Cells',
          visibility: 'friends',
          creator: 'alice_1',
          is_owner: false,
          question_count: 3,
          play_count: 7,
        },
      ],
      error: null,
    })

    const preview = await getStudySetPreview(SET_ID)

    expect(preview).toMatchObject({
      visibility: 'friends',
      isOwner: false,
      questionCount: 3,
      playCount: 7,
    })
  })

  it('returns null when the preview is hidden', async () => {
    supabase.rpc.mockResolvedValue({ data: [], error: null })
    expect(await getStudySetPreview(SET_ID)).toBeNull()
  })
})

describe('several pictures', () => {
  const images = [
    { path: 'u/crop.png', kind: 'code', text: 'x = 1', source: { path: 'u/page.jpg', box: [1, 2, 3, 4], page: 1 } },
    { path: 'u/b.jpg' },
  ]

  it('reads the images column, and image_path when there is none', () => {
    const row = { position: 0, type: 'short_answer', question: 'Q', answer: 'A', image_path: 'u/crop.png', images }
    expect(questionRowToCard(row)).toEqual({ type: 'short_answer', question: 'Q', answer: 'A', imagePath: 'u/crop.png', images })
    expect(questionRowToCard({ ...row, images: null })).toMatchObject({ imagePath: 'u/crop.png' })
    expect(questionRowToCard({ ...row, images: null })).not.toHaveProperty('images')
  })

  it('sends the pictures and the first path when saving', () => {
    const params = toSaveParams({ id: 'x', title: 'T', cards: [{ type: 'short_answer', question: 'Q', answer: 'A', images }] })
    expect(params.p_cards[0]).toMatchObject({ imagePath: 'u/crop.png', images })
  })

  it('still loads sets before the images column exists', async () => {
    const missing = queryResult({ data: null, error: { message: 'column study_questions_1.images does not exist' } })
    const old = queryResult({ data: [setRow], error: null })
    supabase.from.mockReturnValueOnce(missing).mockReturnValueOnce(old)

    const sets = await loadMyStudySets(OWNER_ID)

    expect(sets).toHaveLength(1)
    expect(missing.select.mock.calls[0][0]).toContain('image_path, images)')
    expect(old.select.mock.calls[0][0]).toContain('image_path)')
  })
})
