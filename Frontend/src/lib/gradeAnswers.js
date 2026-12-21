import { supabase } from './supabaseClient.js'

export const MAX_AI_GRADED = 25
export const MAX_AI_CONTEXT = 2000

// items: [{ question, expected, answer, context? }], where context is the text
// read from the question's pictures. Resolves to one boolean per item,
// in order: true when Gemini judged the answer to mean the same thing.
export async function gradeAnswersWithAi(items) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (items.length === 0) return []

  const { data, error } = await supabase.functions.invoke('grade-answers', {
    body: { items },
  })
  if (error) throw new Error(error.message)

  const results = data?.results
  if (
    !Array.isArray(results) ||
    results.length !== items.length ||
    results.some((r) => typeof r !== 'boolean')
  ) {
    throw new Error('The answer checker returned an invalid response.')
  }
  return results
}

// The grade-answers function rejects the whole batch if any item is too long.
export function fitsAiLimits({ question, expected, answer }) {
  return question.length <= 500 && expected.length <= 300 && answer.length <= 300
}
