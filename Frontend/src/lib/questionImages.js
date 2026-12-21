import { supabase } from './supabaseClient.js'

export const QUESTION_IMAGE_BUCKET = 'question-images'
export const QUESTION_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024
const MAX_DIMENSION = 1280
const JPEG_QUALITY = 0.85

export function questionImageUrl(path) {
  if (!supabase || !path) return null
  return supabase.storage.from(QUESTION_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
}

// Shrinks the picture and flattens it onto white (JPEG has no transparency,
// so see-through diagrams would otherwise turn black).
async function toJpegBlob(file) {
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Could not read that picture. Try a JPEG or PNG.')
  }
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob) throw new Error('Could not prepare that picture for upload.')
  return blob
}

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

// Uploads a ready-made JPEG, PNG or WebP into the signed-in user's own folder
// and resolves to the stored path.
export async function uploadImageBlob(blob, userId) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!userId) throw new Error('Log in to add pictures.')
  const extension = EXTENSIONS[blob?.type]
  if (!extension) throw new Error('Choose a picture file.')
  const path = `${userId}/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage
    .from(QUESTION_IMAGE_BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw new Error(`Could not upload the picture: ${error.message}`)
  return path
}

// Uploads into the signed-in user's own folder and resolves to the stored path.
export async function uploadQuestionImage(file, userId) {
  if (!supabase) throw new Error('Supabase is not configured.')
  if (!userId) throw new Error('Log in to add pictures.')
  if (!file.type.startsWith('image/')) throw new Error('Choose a picture file.')
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('That picture is too large. Choose one under 15 MB.')
  }

  return uploadImageBlob(await toJpegBlob(file), userId)
}
