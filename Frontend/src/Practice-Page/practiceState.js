
import { isCorrectAnswer, shuffle } from '../Game-Page/gameEngine.js'

export function startFlashcards(questions, { shuffled = false } = {}) {
  return {
    cards: shuffled ? shuffle(questions) : [...questions],
    position: 0,
    flipped: false,
    shuffled,
    marks: {},
    done: false,
  }
}

export function flashcardsReducer(state, action) {
  switch (action.type) {
    case 'flip':
      if (state.done) return state
      return { ...state, flipped: !state.flipped }
    case 'next':
      if (state.done) return state
      if (state.position + 1 >= state.cards.length) {
        return { ...state, flipped: false, done: true }
      }
      return { ...state, position: state.position + 1, flipped: false }
    case 'prev':
      if (state.done) {
        return { ...state, done: false, position: state.cards.length - 1, flipped: false }
      }
      if (state.position === 0) return state
      return { ...state, position: state.position - 1, flipped: false }
    case 'mark': {
      if (state.done) return state
      const card = state.cards[state.position]
      const marked = { ...state, marks: { ...state.marks, [card.id]: action.mark } }
      return flashcardsReducer(marked, { type: 'next' })
    }
    case 'shuffle': {
      const shuffled = !state.shuffled
      const cards = shuffled
        ? shuffle(state.cards)
        : [...state.cards].sort((a, b) => a.id - b.id)
      return { ...state, cards, shuffled, position: 0, flipped: false, done: false }
    }
    case 'restart':
      return startFlashcards(action.questions, { shuffled: state.shuffled })
    default:
      return state
  }
}

export function countMarks(state) {
  let known = 0
  let learning = 0
  for (const card of state.cards) {
    if (state.marks[card.id] === 'known') known++
    else if (state.marks[card.id] === 'learning') learning++
  }
  return { known, learning }
}

export function stillLearning(state) {
  return state.cards.filter((card) => state.marks[card.id] === 'learning')
}

export function startPractice(questions) {
  return {
    questions: shuffle(questions),
    position: 0,
    feedback: null,
    results: [],
    done: false,
    round: 0,
  }
}

function recordFeedback(state, feedback) {
  const question = state.questions[state.position]
  return {
    ...state,
    feedback,
    results: [
      ...state.results,
      { question, response: feedback.response, correct: feedback.correct, gaveUp: Boolean(feedback.gaveUp) },
    ],
  }
}

export function practiceReducer(state, action) {
  switch (action.type) {
    case 'answer': {
      if (state.feedback || state.done) return state
      const question = state.questions[state.position]
      return recordFeedback(state, {
        response: action.response,
        correct: isCorrectAnswer(question, action.response),
      })
    }
    case 'give-up':
      if (state.feedback || state.done) return state
      return recordFeedback(state, { response: undefined, correct: false, gaveUp: true })
    case 'count-as-right': {
      const { feedback } = state
      const question = state.questions[state.position]
      if (!feedback || feedback.correct || feedback.gaveUp) return state
      if (question.type !== 'short_answer') return state
      const results = [...state.results]
      results[results.length - 1] = { ...results[results.length - 1], correct: true }
      return {
        ...state,
        feedback: { ...feedback, correct: true, countedByPlayer: true },
        results,
      }
    }
    case 'next':
      if (!state.feedback) return state
      if (state.position + 1 >= state.questions.length) {
        return { ...state, feedback: null, done: true }
      }
      return { ...state, position: state.position + 1, feedback: null }
    case 'restart':
      return { ...startPractice(action.questions), round: state.round + 1 }
    default:
      return state
  }
}

export function missedQuestions(state) {
  return state.results.filter((result) => !result.correct).map((result) => result.question)
}
