import { supabase } from './supabaseClient.js'
import { imageFields } from './cardImages.js'

// Study sets live in the study_sets table, one row per set, with their cards
// in study_questions. The app still works with the same set shape as before
// ({ id, title, cards, createdAt, updatedAt }), plus subject, tags,
// visibility and playCount.

export const VISIBILITY_OPTIONS = [
  {
    value: 'private',
    label: 'Private',
    description: 'Only you can see it.',
  },
  {
    value: 'friends',
    label: 'Friends',
    description: 'You and your friends can see it.',
  },
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone can find it on Discover.',
  },
]

export const DEFAULT_VISIBILITY = 'private'

export const DISCOVER_SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'most_played', label: 'Most played' },
]

export const MAX_TAGS = 10
export const MAX_TAG_LENGTH = 40

const QUESTION_COLUMNS = 'position, type, question, answer, options, correct_indexes, image_path'
const setColumns = (questionColumns) =>
  `id, owner_id, title, subject, tags, visibility, play_count, cloned_from, created_at, updated_at, study_questions(${questionColumns})`
const SET_COLUMNS = setColumns(`${QUESTION_COLUMNS}, images`)
const SET_COLUMNS_WITHOUT_IMAGES = setColumns(QUESTION_COLUMNS)

// Sets still load before the study_questions.images migration has been run.
async function selectSets(query) {
  const result = await query(SET_COLUMNS)
  if (/images/.test(result.error?.message ?? '')) return query(SET_COLUMNS_WITHOUT_IMAGES)
  return result
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }
  return supabase
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isStudySetId(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function isVisibility(value) {
  return VISIBILITY_OPTIONS.some((option) => option.value === value)
}

export function visibilityLabel(value) {
  return (
    VISIBILITY_OPTIONS.find((option) => option.value === value)?.label ??
    'Private'
  )
}

// "bio, AP Bio,  cells" -> ['bio', 'AP Bio', 'cells']. Blank and repeated
// tags (ignoring case) are dropped, and only the first MAX_TAGS are kept.
export function parseTags(input) {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(',')
  const seen = new Set()
  const tags = []

  for (const value of raw) {
    const tag = String(value ?? '').trim().slice(0, MAX_TAG_LENGTH)
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
    if (tags.length === MAX_TAGS) break
  }

  return tags
}

export function formatTags(tags) {
  return (tags ?? []).join(', ')
}

// A study_questions row -> the card shape the games and editor use.
// imagePath is only present on cards that have a picture, and images when
// a picture carries more than its path or there are several.
export function questionRowToCard(row) {
  const type = row.type ?? 'short_answer'
  const image = imageFields({ images: row.images, imagePath: row.image_path })

  if (type === 'multiple_choice') {
    return {
      type,
      question: row.question ?? '',
      options: Array.isArray(row.options) ? [...row.options] : [],
      correctIndexes: Array.isArray(row.correct_indexes)
        ? [...row.correct_indexes]
        : [0],
      ...image,
    }
  }

  if (type === 'true_false') {
    return { type, question: row.question ?? '', answer: row.answer === true, ...image }
  }

  return {
    type: 'short_answer',
    question: row.question ?? '',
    answer: row.answer == null ? '' : String(row.answer),
    ...image,
  }
}

// A study_sets row (with its study_questions) -> the set shape the app uses.
export function rowToStudySet(row) {
  const questions = [...(row.study_questions ?? [])].sort(
    (a, b) => a.position - b.position,
  )

  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    subject: row.subject ?? '',
    tags: Array.isArray(row.tags) ? [...row.tags] : [],
    visibility: isVisibility(row.visibility) ? row.visibility : DEFAULT_VISIBILITY,
    playCount: row.play_count ?? 0,
    clonedFrom: row.cloned_from ?? null,
    cards: questions.map(questionRowToCard),
    createdAt: row.created_at,
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}),
  }
}

// The arguments save_study_set expects for one set.
export function toSaveParams(set) {
  return {
    p_id: set.id,
    p_title: String(set.title ?? '').trim(),
    p_subject: String(set.subject ?? '').trim() || null,
    p_tags: parseTags(set.tags ?? []),
    p_visibility: isVisibility(set.visibility)
      ? set.visibility
      : DEFAULT_VISIBILITY,
    p_cards: (set.cards ?? []).map((card) => {
      const image = imageFields(card)
      if (card.type === 'multiple_choice') {
        return {
          type: card.type,
          question: card.question,
          options: card.options ?? [],
          correctIndexes: card.correctIndexes ?? [0],
          ...image,
        }
      }
      return {
        type: card.type ?? 'short_answer',
        question: card.question,
        answer: card.answer,
        ...image,
      }
    }),
    p_created_at: set.createdAt ?? null,
  }
}

// The discover_study_sets row -> what the Discover page shows.
export function discoverRowToSummary(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject ?? '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    creator: row.creator ?? 'Unknown player',
    questionCount: row.question_count ?? 0,
    playCount: row.play_count ?? 0,
    createdAt: row.created_at,
  }
}

export function previewRowToPreview(row) {
  return {
    ...discoverRowToSummary(row),
    visibility: isVisibility(row.visibility) ? row.visibility : DEFAULT_VISIBILITY,
    isOwner: row.is_owner === true,
    updatedAt: row.updated_at ?? null,
  }
}

export function formatCount(count, singular, plural = `${singular}s`) {
  const value = Number(count) || 0
  return `${value} ${value === 1 ? singular : plural}`
}

export async function loadMyStudySets(userId) {
  const client = requireSupabase()

  const { data, error } = await selectSets((columns) =>
    client
      .from('study_sets')
      .select(columns)
      .eq('owner_id', userId)
      .order('created_at', { ascending: false }),
  )

  if (error) throw new Error(error.message)
  return (data ?? []).map(rowToStudySet)
}

// Any set the signed-in user may see: their own, their friends' friends-only
// sets and public sets. Returns null when it doesn't exist or is hidden.
export async function fetchStudySet(id) {
  const client = requireSupabase()
  if (!isStudySetId(id)) return null

  const { data, error } = await selectSets((columns) =>
    client.from('study_sets').select(columns).eq('id', id).maybeSingle(),
  )

  if (error) throw new Error(error.message)
  return data ? rowToStudySet(data) : null
}

export async function saveStudySet(set) {
  const client = requireSupabase()
  const { error } = await client.rpc('save_study_set', toSaveParams(set))
  if (error) throw new Error(error.message)
}

export async function deleteStudySet(id) {
  const client = requireSupabase()

  // .select() so an RLS-blocked delete shows up as a failure.
  const { data, error } = await client
    .from('study_sets')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) throw new Error(error.message)
  if (!data?.length) {
    throw new Error('Could not delete the study set. Check that you are signed in.')
  }
}

export async function cloneStudySet(id) {
  const client = requireSupabase()
  const { data, error } = await client.rpc('clone_study_set', { p_id: id })
  if (error) throw new Error(error.message)
  return data
}

export async function discoverStudySets({
  query = '',
  sort = 'newest',
  limit = 24,
  offset = 0,
} = {}) {
  const client = requireSupabase()

  const { data, error } = await client.rpc('discover_study_sets', {
    p_query: String(query ?? '').trim(),
    p_sort: DISCOVER_SORTS.some((option) => option.value === sort)
      ? sort
      : 'newest',
    p_limit: limit,
    p_offset: offset,
  })

  if (error) throw new Error(error.message)
  return (data ?? []).map(discoverRowToSummary)
}

export async function getStudySetPreview(id) {
  const client = requireSupabase()
  if (!isStudySetId(id)) return null

  const { data, error } = await client.rpc('get_study_set_preview', {
    p_id: id,
  })

  if (error) throw new Error(error.message)
  const row = Array.isArray(data) ? data[0] : data
  return row ? previewRowToPreview(row) : null
}
