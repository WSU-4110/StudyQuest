import { supabase } from './supabaseClient.js'
import { extractFromFile } from './extractFile.js'
import {
  MAX_REPAIRS,
  applyMathRepairs,
  cleanCardMath,
  findMathProblems,
} from './cardMath.js'
import { uploadImageBlob } from './questionImages.js'
import { attachVisuals, openPageSource } from './visualCrops.js'

export const MAX_COUNT = 100
// One Edge Function call has to finish within Supabase's ~150s limit, so
// bigger requests are split into batches of this size.
export const BATCH_SIZE = 20
export const MAX_LOCATE = 20

const SHOWN_CONTENT =
  'algorithms?|pseudo-?code|code|programs?|snippets?|listings?|tables?|matrix|matrices|graphs?|trees?|heaps?|diagrams?|figures?|charts?|plots?|circuits?|state machines?|automat(?:on|a)|networks?|alignments?|illustrations?'
const POINTS_AT_CONTENT = new RegExp(
  `\\b(?:following|below|above|shown|given|pictured|depicted)\\b[\\s\\S]*\\b(?:${SHOWN_CONTENT})\\b|\\b(?:${SHOWN_CONTENT})\\b[\\s\\S]*\\b(?:below|above|shown|pictured|depicted)\\b|\\b(?:the|this|these)\\s+(?:[\\w'-]+\\s+){0,3}(?:${SHOWN_CONTENT})\\b`,
  'i',
)

export const pointsAtContent = (card) =>
  !card.visuals?.length && POINTS_AT_CONTENT.test(String(card.question ?? ''))

// The typed question count as a whole number from 1 to MAX_COUNT, or null.
export function parseCount(value) {
  if (String(value ?? '').trim() === '') return null
  const count = Number(value)
  return Number.isInteger(count) && count >= 1 && count <= MAX_COUNT ? count : null
}

async function requestBatch(material, count, avoid) {
  const { data, error } = await supabase.functions.invoke('generate-questions', {
    body: { ...material, count, avoid },
  })

  if (error) {
    // FunctionsHttpError carries the function's JSON error body in error.context
    let message = 'Question generation failed. Please try again.'
    try {
      const details = await error.context?.json?.()
      if (details?.error) message = details.error
    } catch {
      /* keep default message */
    }
    throw new Error(message)
  }

  return { title: data.title ?? '', cards: data.cards ?? [] }
}

const questionKey = (card) => card.question.trim().toLowerCase().replace(/\s+/g, ' ')

export async function formatCardMath(cards) {
  const cleaned = cards.map(cleanCardMath)
  const broken = findMathProblems(cleaned).slice(0, MAX_REPAIRS)
  if (broken.length === 0) return cleaned

  let fixed = []
  try {
    const { data, error } = await supabase.functions.invoke('generate-questions', {
      body: { repair: broken.map(({ text, problems }) => ({ text, problems })) },
    })
    if (!error && Array.isArray(data?.fixed)) fixed = data.fixed
  } catch {
    fixed = []
  }
  return applyMathRepairs(cleaned, broken, fixed)
}

async function locateBatch(material, questions) {
  try {
    const { data, error } = await supabase.functions.invoke('generate-questions', {
      body: { ...material, locate: questions },
    })
    return !error && Array.isArray(data?.visuals) ? data.visuals : []
  } catch {
    return []
  }
}

export async function findMissingVisuals(material, cards, onStatus) {
  if (!material?.pdf && !material?.images?.length) return cards
  const wanted = cards.flatMap((card, index) => (pointsAtContent(card) ? [index] : []))
  if (wanted.length === 0) return cards

  onStatus?.('Finding pictures for your questions…')
  const found = [...cards]
  for (let start = 0; start < wanted.length; start += MAX_LOCATE) {
    const indexes = wanted.slice(start, start + MAX_LOCATE)
    const visuals = await locateBatch(material, indexes.map((index) => cards[index].question))
    indexes.forEach((index, i) => {
      if (Array.isArray(visuals[i]) && visuals[i].length > 0) {
        found[index] = { ...found[index], visuals: visuals[i] }
      }
    })
  }
  return found
}

async function addPictures(file, cards, userId, onStatus) {
  const wanted = cards.some((card) => card.visuals?.length)
  if (!wanted || !userId) return attachVisuals(cards.map((card) => ({ ...card, visuals: [] })), {})
  onStatus?.('Cropping pictures from your file…')
  let source = null
  try {
    source = await openPageSource(file)
  } catch {
    source = null
  }
  return attachVisuals(cards, { source, upload: (blob) => uploadImageBlob(blob, userId) })
}

async function finishCards(file, cards, material, { userId, onStatus } = {}) {
  const located = userId ? await findMissingVisuals(material, cards, onStatus) : cards
  return addPictures(file, await formatCardMath(located), userId, onStatus)
}

// Uploads → the PDF itself, or text/images → Supabase Edge Function (which calls
// Gemini with the secret key). Card math is cleaned and checked before it is returned.
// Resolves to { title, cards, warning } where cards already match the app's
// study set card shape. warning is set when a later batch failed and fewer
// questions came back than were asked for.
// onProgress(done, total) is called after each batch. With options.userId,
// content a question needs to be seen, such as code or a diagram, is cropped
// from the file and attached as pictures.
export async function generateCardsFromFile(file, count = 10, onProgress, options = {}) {
  if (!supabase) {
    throw new Error('Supabase is not configured, so questions cannot be generated.')
  }

  const extracted = await extractFromFile(file)
  const extractedMaterial =
    extracted.kind === 'text' ? { text: extracted.text } : { images: extracted.images }
  const pictureMaterial = extracted.pdf ? { pdf: extracted.pdf } : extractedMaterial
  let material = pictureMaterial

  async function requestMaterial(count, avoid) {
    if (material.pdf) {
      try {
        return await requestBatch(material, count, avoid)
      } catch {
        material = extractedMaterial
      }
    }
    return requestBatch(material, count, avoid)
  }

  let title = ''
  const cards = []
  const seen = new Set()
  // One spare request makes up for batches that come back short.
  const maxRequests = Math.ceil(count / BATCH_SIZE) + 1

  for (let request = 0; request < maxRequests && cards.length < count; request++) {
    let batch
    try {
      batch = await requestMaterial(
        Math.min(BATCH_SIZE, count - cards.length),
        cards.map((card) => card.question),
      )
    } catch (err) {
      if (cards.length === 0) throw err
      return {
        title,
        cards: await finishCards(file, cards, pictureMaterial, options),
        warning: `Only ${cards.length} of ${count} questions could be generated: ${err.message}`,
      }
    }

    title ||= batch.title
    const before = cards.length
    for (const card of batch.cards) {
      const key = questionKey(card)
      if (cards.length < count && !seen.has(key)) {
        seen.add(key)
        cards.push(card)
      }
    }
    onProgress?.(cards.length, count)
    // The material has run out of new questions.
    if (cards.length === before) break
  }

  return { title, cards: await finishCards(file, cards, pictureMaterial, options), warning: null }
}
