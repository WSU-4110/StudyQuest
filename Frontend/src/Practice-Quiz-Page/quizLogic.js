// Pure quiz helpers: no React, no Supabase. Works on cards from studysets.sets.

import { isCloseMatch } from '../lib/answerMatch.js'
import { imageFields } from '../lib/cardImages.js'

export function getCardType(card) {
  return card.type ?? 'short_answer'
}

function getCorrectIndexes(card) {
  if (Array.isArray(card.correctIndexes)) return card.correctIndexes
  if (typeof card.correctIndex === 'number') return [card.correctIndex]
  return []
}

// Cards have no id, so the card's position in the set is the question id.
// Cards that can't be scored (missing answer/options) are skipped.
export function generateQuiz(studySet, { shuffle = false } = {}) {
  const cards = studySet?.cards ?? []
  const questions = []

  cards.forEach((card, index) => {
    const type = getCardType(card)
    const prompt = String(card.question ?? '').trim()
    if (!prompt) return
    const image = imageFields(card)

    if (type === 'multiple_choice') {
      const options = Array.isArray(card.options) ? card.options : []
      const correctIndexes = getCorrectIndexes(card)
      if (options.length < 2 || correctIndexes.length === 0) return
      questions.push({ id: index, type, prompt, options, correctIndexes, ...image })
    } else if (type === 'true_false') {
      if (typeof card.answer !== 'boolean') return
      questions.push({ id: index, type, prompt, answer: card.answer, ...image })
    } else {
      const answer = String(card.answer ?? '').trim()
      if (!answer) return
      questions.push({ id: index, type: 'short_answer', prompt, answer, ...image })
    }
  })

  if (shuffle) {
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[questions[i], questions[j]] = [questions[j], questions[i]]
    }
  }

  return questions
}

export function isCorrect(question, response) {
  switch (question.type) {
    case 'short_answer':
      return isCloseMatch(response, question.answer)
    case 'true_false':
      return response === question.answer
    case 'multiple_choice': {
      const picked = [...(response ?? [])].sort((a, b) => a - b)
      const correct = [...question.correctIndexes].sort((a, b) => a - b)
      return (
        picked.length === correct.length &&
        picked.every((value, i) => value === correct[i])
      )
    }
    default:
      return false
  }
}

export function formatCorrectAnswer(question) {
  if (question.type === 'true_false') return question.answer ? 'True' : 'False'
  if (question.type === 'multiple_choice') {
    return question.correctIndexes.map((i) => question.options[i]).join(', ')
  }
  return question.answer
}

export function formatResponse(question, response) {
  if (response === undefined || response === null || response === '') {
    return 'No answer'
  }
  if (question.type === 'true_false') return response ? 'True' : 'False'
  if (question.type === 'multiple_choice') {
    return response.length
      ? response.map((i) => question.options[i]).join(', ')
      : 'No answer'
  }
  return String(response)
}

// responses: { [questionId]: string | boolean | number[] }
export function scoreQuiz(questions, responses) {
  const results = questions.map((question) => ({
    question,
    response: responses[question.id],
    correct: isCorrect(question, responses[question.id]),
  }))
  const score = results.filter((r) => r.correct).length
  const total = questions.length
  const percent = total ? Math.round((score / total) * 100) : 0
  return { score, total, percent, results }
}
// Wrong typed answers worth a second look from the AI grader.
export function answersToRecheck(scored) {
  return scored.results.filter(
    ({ question, response, correct }) =>
      !correct &&
      question.type === 'short_answer' &&
      String(response ?? '').trim() !== '',
  )
}

// Marks the given question ids correct and recounts the score.
export function acceptAnswers(scored, questionIds) {
  const accepted = new Set(questionIds)
  if (accepted.size === 0) return scored
  const results = scored.results.map((result) =>
    !result.correct && accepted.has(result.question.id)
      ? { ...result, correct: true, acceptedByAi: true }
      : result,
  )
  const score = results.filter((r) => r.correct).length
  const percent = scored.total ? Math.round((score / scored.total) * 100) : 0
  return { ...scored, score, percent, results }
}
