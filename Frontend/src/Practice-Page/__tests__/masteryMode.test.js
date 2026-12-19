import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../Game-Page/gameEngine.js', async (importOriginal) => ({
  ...(await importOriginal()),
  shuffle: (items) => [...items],
}))

import {
  asChoice,
  cardKey,
  countStatuses,
  distractorsFor,
  formatFor,
  isLongAnswer,
  loadSave,
  masteryPercent,
  masteryReducer,
  pickRound,
  responseForKey,
  snapshot,
  startMastery,
  writeSave,
} from '../masteryMode.js'

const sa = (id, prompt, answer) => ({ id, type: 'short_answer', prompt, answer })
const tf = (id, prompt, answer) => ({ id, type: 'true_false', prompt, answer })

const tfSet = (count) =>
  Array.from({ length: count }, (_, i) => tf(i, `Fact ${i}`, i % 2 === 0))

function rightAnswer({ format, question }) {
  if (format === 'choice') return question.correctIndexes
  return question.answer
}

function wrongAnswer({ format, question }) {
  if (format === 'choice') return question.correctIndexes[0] === 0 ? [1] : [0]
  if (format === 'true_false') return !question.answer
  return 'definitely wrong'
}

const play = (state, response) => masteryReducer(state, { type: 'answer', response })
const next = (state) => masteryReducer(state, { type: 'next' })
const right = (state) => next(play(state, rightAnswer(state.current)))
const wrong = (state) => next(play(state, wrongAnswer(state.current)))

afterEach(() => localStorage.clear())

describe('card keys', () => {
  it('ignores case and spacing but not the answer', () => {
    expect(cardKey(sa(0, ' What  is H2O? ', 'Water'))).toBe(cardKey(sa(5, 'what is h2o?', 'water')))
    expect(cardKey(sa(0, 'What is H2O?', 'Water'))).not.toBe(cardKey(sa(0, 'What is H2O?', 'Ice')))
    expect(cardKey(tf(0, 'Sky is blue', true))).not.toBe(cardKey(sa(0, 'Sky is blue', 'True')))
  })

  it('drops duplicate cards', () => {
    const state = startMastery([sa(0, 'Cat?', 'Feline'), sa(1, 'cat?', 'feline')])
    expect(state.cards).toHaveLength(1)
  })
})

describe('question formats', () => {
  const pool = [
    sa(0, 'Powerhouse of the cell?', 'Mitochondria'),
    sa(1, 'Makes proteins?', 'Ribosome'),
    sa(2, 'Holds DNA?', 'Nucleus'),
    sa(3, 'Year WW2 ended?', '1945'),
    sa(4, 'Essay?', 'A'.repeat(80)),
    tf(5, 'Cells divide.', true),
  ]

  it('spots long answers', () => {
    expect(isLongAnswer('short')).toBe(false)
    expect(isLongAnswer('x'.repeat(61))).toBe(true)
    expect(isLongAnswer('line one\nline two')).toBe(true)
  })

  it('takes distractors from other short answers, similar kind first', () => {
    expect(distractorsFor(pool[0], pool)).toEqual(['Ribosome', 'Nucleus', '1945'])
    expect(distractorsFor(pool[3], pool)[0]).toBe('Nucleus')
    expect(distractorsFor(pool[3], [...pool, sa(9, 'Moon landing?', '1969')])[0]).toBe('1969')
  })

  it('never offers a near copy of the answer as a wrong choice', () => {
    const cards = [
      sa(0, 'Q1', 'Mitochondria'),
      sa(1, 'Q2', 'mitochondria'),
      sa(2, 'Q3', 'The mitochondria'),
      sa(3, 'Q4', 'Mitochondira'),
      sa(4, 'Q5', 'Golgi'),
    ]
    expect(distractorsFor(cards[0], cards)).toEqual(['Golgi'])
  })

  it('builds a multiple choice version that marks the real answer', () => {
    const choice = asChoice(pool[0], pool)
    expect(choice.type).toBe('multiple_choice')
    expect(choice.options).toHaveLength(4)
    expect(new Set(choice.options).size).toBe(4)
    expect(choice.options[choice.correctIndexes[0]]).toBe('Mitochondria')
  })

  it('starts short answers as choices and moves to typing', () => {
    expect(formatFor(pool[0], 0, pool)).toBe('choice')
    expect(formatFor(pool[0], 1, pool)).toBe('typed')
    expect(formatFor(pool[0], 0, pool.slice(0, 2))).toBe('typed')
    expect(formatFor(pool[4], 0, pool)).toBe('choice')
    expect(formatFor(pool[4], 1, pool)).toBe('choice')
    expect(formatFor(pool[4], 0, [pool[4], pool[0]])).toBe('typed')
    expect(formatFor(pool[5], 0, pool)).toBe('true_false')
    const mc = { id: 6, type: 'multiple_choice', prompt: 'Pick', options: ['a', 'b'], correctIndexes: [0] }
    expect(formatFor(mc, 1, pool)).toBe('choice')
  })
})

describe('rounds', () => {
  it('asks at most seven cards a round, learning ones first', () => {
    const cards = startMastery(tfSet(10)).cards
    const progress = { [cards[9].key]: { level: 1 }, [cards[8].key]: { level: 0 } }
    const round = pickRound(cards, progress)
    expect(round).toHaveLength(7)
    expect(round.slice(0, 2)).toEqual([cards[8].key, cards[9].key])
  })

  it('skips mastered cards and loads saved progress', () => {
    const questions = tfSet(3)
    const saved = { progress: { [cardKey(questions[0])]: { level: 2 }, junk: { level: 1 } } }
    const state = masteryReducer(startMastery(questions, saved), { type: 'resume' })
    expect(state.progress).toEqual({ [cardKey(questions[0])]: { level: 2 } })
    expect(state.roundKeys).not.toContain(cardKey(questions[0]))
    expect(countStatuses(state)).toEqual({ new: 2, learning: 0, mastered: 1 })
    expect(masteryPercent(state)).toBe(33)
  })

  it('ignores broken saved progress', () => {
    const questions = tfSet(2)
    const state = startMastery(questions, { progress: { [cardKey(questions[0])]: { level: 'high' } } })
    expect(state.progress).toEqual({})
    expect(state.phase).toBe('question')
  })

  it('goes straight to the end when every card is mastered', () => {
    const questions = tfSet(2)
    const progress = Object.fromEntries(questions.map((q) => [cardKey(q), { level: 2 }]))
    expect(startMastery(questions, { progress }).phase).toBe('done')
  })
})

describe('mastery reducer', () => {
  it('needs two right answers to master a card', () => {
    let state = startMastery(tfSet(1))
    const { key } = state.current
    state = right(state)
    expect(state.phase).toBe('checkpoint')
    expect(state.progress[key]).toEqual({ level: 1 })

    state = masteryReducer(state, { type: 'next-round' })
    expect(state.round).toBe(2)
    state = right(state)
    expect(state.progress[key]).toEqual({ level: 2 })
    expect(state.phase).toBe('done')
  })

  it('sends a missed card back to the start and asks it again later in the round', () => {
    let state = startMastery(tfSet(3), {})
    const missedKey = state.current.key
    state = wrong(state)
    expect(state.progress[missedKey]).toEqual({ level: 0 })
    expect(state.queue.at(-1)).toBe(missedKey)

    state = right(right(state))
    expect(state.current.key).toBe(missedKey)
    state = wrong(state)
    expect(state.phase).toBe('checkpoint')
    expect(state.results).toEqual([
      { key: missedKey, correct: false },
      { key: state.roundKeys[1], correct: true },
      { key: state.roundKeys[2], correct: true },
    ])

    state = masteryReducer(state, { type: 'next-round' })
    expect(state.current.key).toBe(missedKey)
  })

  it('does not repeat the last card of a round straight away', () => {
    let state = startMastery(tfSet(1))
    state = wrong(state)
    expect(state.phase).toBe('checkpoint')
  })

  it('keeps a streak and remembers the best one', () => {
    let state = startMastery(tfSet(4))
    state = right(right(right(state)))
    expect(state.streak).toBe(3)
    state = wrong(state)
    expect(state.streak).toBe(0)
    expect(state.bestStreak).toBe(3)
  })

  it('reveals the answer when the player gives up', () => {
    let state = startMastery(tfSet(2))
    const { key } = state.current
    state = masteryReducer(state, { type: 'give-up' })
    expect(state.feedback).toMatchObject({ gaveUp: true, correct: false })
    expect(state.progress[key]).toEqual({ level: 0 })
    expect(masteryReducer(state, { type: 'answer', response: true })).toBe(state)
  })

  it('lets the player overrule a typed answer only', () => {
    let state = startMastery([sa(0, 'Powerhouse?', 'Mitochondria')], {})
    expect(state.current.format).toBe('typed')
    state = play(state, 'the mighty mitochondrion')
    expect(state.feedback.correct).toBe(false)

    state = masteryReducer(state, { type: 'override' })
    expect(state.feedback).toMatchObject({ correct: true, countedByPlayer: true })
    expect(state.progress[state.current.key]).toEqual({ level: 1 })
    expect(state.streak).toBe(1)

    let truth = startMastery(tfSet(1))
    truth = play(truth, wrongAnswer(truth.current))
    expect(masteryReducer(truth, { type: 'override' })).toBe(truth)
  })

  it('asks long answers as choices against other long answers', () => {
    const osmosis = sa(0, 'Explain osmosis.', 'Water moves across a membrane toward the side with more solute.')
    const diffusion = sa(1, 'Explain diffusion.', 'Particles spread from where there are many to where there are few.')
    const cards = [osmosis, diffusion, sa(2, 'Cell unit?', 'Cell'), sa(3, 'Gas?', 'Oxygen')]
    expect(distractorsFor(osmosis, cards)[0]).toBe(diffusion.answer)

    const state = startMastery(cards)
    expect(state.current.format).toBe('choice')
    expect(state.current.question.options).toContain(osmosis.answer)
  })

  it('marks a missed card when it comes back', () => {
    let state = startMastery(tfSet(3))
    const missedKey = state.current.key
    expect(state.current).toMatchObject({ missed: false, retry: false })

    state = right(right(wrong(state)))
    expect(state.current).toMatchObject({ key: missedKey, missed: true, retry: true })

    state = masteryReducer(wrong(state), { type: 'next-round' })
    expect(state.current).toMatchObject({ key: missedKey, missed: true, retry: false })

    state = right(state)
    expect(state.current).toMatchObject({ missed: false, retry: false, level: 1 })
  })

  it('answers from number keys', () => {
    let state = startMastery([tf(0, 'Cells divide.', true)])
    state = masteryReducer(state, { type: 'pick', index: 0 })
    expect(state.feedback).toMatchObject({ response: true, correct: true })
    expect(masteryReducer(state, { type: 'pick', index: 1 })).toBe(state)
  })

  it('maps number keys to answers', () => {
    const choice = { format: 'choice', question: { options: ['a', 'b', 'c'], correctIndexes: [2] } }
    expect(responseForKey(choice, 1)).toEqual([1])
    expect(responseForKey(choice, 3)).toBeNull()
    expect(responseForKey({ ...choice, question: { ...choice.question, correctIndexes: [0, 1] } }, 0)).toBeNull()
    expect(responseForKey({ format: 'true_false' }, 1)).toBe(false)
    expect(responseForKey({ format: 'typed' }, 0)).toBeNull()
  })

  it('starts over with a clean slate', () => {
    let state = right(startMastery(tfSet(2)))
    state = masteryReducer(state, { type: 'reset' })
    expect(state.progress).toEqual({})
    expect(state.round).toBe(1)
    expect(state.phase).toBe('question')
  })
})

describe('leaving and coming back', () => {
  const comeBack = (state, questions = tfSet(4)) => {
    writeSave('u1:s1', state)
    return startMastery(questions, loadSave('u1:s1'))
  }

  it('starts fresh when there is nothing saved', () => {
    expect(startMastery(tfSet(2), loadSave('u1:s1')).phase).toBe('question')
  })

  it('offers to continue a run and picks up on the same card', () => {
    const questions = tfSet(4)
    let state = right(right(startMastery(questions)))
    const waiting = state.current.key

    state = comeBack(state, questions)
    expect(state.phase).toBe('resume')
    expect(masteryReducer(state, { type: 'answer', response: true })).toBe(state)

    state = masteryReducer(state, { type: 'resume' })
    expect(state.phase).toBe('question')
    expect(state.round).toBe(1)
    expect(state.current.key).toBe(waiting)
    expect(state.results).toHaveLength(2)
    expect(state.streak).toBe(2)
  })

  it('does not ask an answered card again when the player left before moving on', () => {
    const questions = tfSet(3)
    let state = startMastery(questions)
    const answered = state.current.key
    state = play(state, wrongAnswer(state.current))

    const saved = snapshot(state)
    expect(saved.session.queue[0]).not.toBe(answered)
    expect(saved.session.queue.at(-1)).toBe(answered)
    expect(saved.progress[answered]).toEqual({ level: 0 })
  })

  it('returns to the round summary if that is where the player left', () => {
    const questions = tfSet(1)
    const state = comeBack(right(startMastery(questions)), questions)
    expect(masteryReducer(state, { type: 'resume' }).phase).toBe('checkpoint')
  })

  it('starts a new round when the saved cards were deleted', () => {
    const questions = tfSet(3)
    let state = right(startMastery(questions))
    state = comeBack(state, [questions[0], tf(9, 'New fact', true)])
    state = masteryReducer(state, { type: 'resume' })
    expect(state.phase).toBe('question')
    expect(state.round).toBe(2)
  })

  it('can restart from the welcome back screen', () => {
    const questions = tfSet(2)
    let state = comeBack(right(startMastery(questions)), questions)
    state = masteryReducer(state, { type: 'reset' })
    expect(state.phase).toBe('question')
    expect(state.progress).toEqual({})
    writeSave('u1:s1', state)
    expect(localStorage.getItem('studyquest:mastery:u1:s1')).toBeNull()
  })

  it('shrugs off unreadable or odd saves', () => {
    localStorage.setItem('studyquest:mastery:u1:s1', '{nope')
    expect(loadSave('u1:s1')).toEqual({})

    const questions = tfSet(2)
    const progress = { [cardKey(questions[0])]: { level: 1 } }
    const odd = { progress, session: { round: -3, queue: 'x', results: [null, { key: 'gone' }], streak: 'lots' } }
    const state = masteryReducer(startMastery(questions, odd), { type: 'resume' })
    expect(state.phase).toBe('question')
    expect(state.round).toBe(2)
    expect(state.results).toEqual([])
    expect(state.streak).toBe(0)
  })
})
