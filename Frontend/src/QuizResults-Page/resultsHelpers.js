export const MAX_TIP_QUESTIONS = 10

export async function getTipsErrorMessage(error) {
  if (error?.name === 'FunctionsFetchError') {
    const cause = error.context
    if (cause?.name === 'AbortError') {
      return 'The request timed out. Please try again; if it keeps happening, check the study-tips function logs in Supabase.'
    }
    if (cause?.message) {
      return `The browser could not reach the study-tips function: ${cause.message}`
    }
  }

  const response = error?.context
  if (response instanceof Response) {
    try {
      const body = await response.clone().json()
      if (typeof body?.details === 'string') {
        return `${body.error ?? 'Tips request failed.'} ${body.details}`
      }
      if (typeof body?.error === 'string') return body.error
    } catch {
      // Fall back to the Supabase error when the response is not JSON.
    }
  }

  return error?.message ?? 'Could not generate study tips.'
}

export function isValidTipsResponse(data) {
  return (
    Array.isArray(data?.tips) &&
    data.tips.length >= 2 &&
    data.tips.length <= 3 &&
    data.tips.every((tip) => typeof tip === 'string')
  )
}

export function getModeLabel(modeId) {
  return modeId === 'practice-quiz' ? 'Practice quiz' : modeId
}

export function normalizeMissedQuestions(value) {
  return Array.isArray(value) ? value : []
}

export function getMissedToTip(missed) {
  return missed.slice(0, MAX_TIP_QUESTIONS)
}
