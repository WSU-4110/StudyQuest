import { supabase } from './supabaseClient.js'
import { extractFromFile } from './extractFile.js'

export const MAX_COUNT = 100
// One Edge Function call has to finish within Supabase's ~150s limit, so
// bigger requests are split into batches of this size.
export const BATCH_SIZE = 20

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

// Uploads → text/images → Supabase Edge Function (which calls Gemini with the secret key).
// Resolves to { title, cards, warning } where cards already match the app's
// study set card shape. warning is set when a later batch failed and fewer
// questions came back than were asked for.
// onProgress(done, total) is called after each batch.
export async function generateCardsFromFile(file, count = 10, onProgress) {
  if (!supabase) {
    throw new Error('Supabase is not configured, so questions cannot be generated.')
  }

  const extracted = await extractFromFile(file)
  const material =
    extracted.kind === 'text' ? { text: extracted.text } : { images: extracted.images }

  let title = ''
  const cards = []
  const seen = new Set()
  // One spare request makes up for batches that come back short.
  const maxRequests = Math.ceil(count / BATCH_SIZE) + 1

  for (let request = 0; request < maxRequests && cards.length < count; request++) {
    let batch
    try {
      batch = await requestBatch(
        material,
        Math.min(BATCH_SIZE, count - cards.length),
        cards.map((card) => card.question),
      )
    } catch (err) {
      if (cards.length === 0) throw err
      return {
        title,
        cards,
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

  return { title, cards, warning: null }
}
