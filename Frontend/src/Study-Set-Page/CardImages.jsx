import { useRef, useState } from 'react'
import QuestionImage from '../components/QuestionImage.jsx'
import { MAX_CARD_IMAGES, VISUAL_KINDS, cardImages, imageAlt } from '../lib/cardImages.js'
import { QUESTION_IMAGE_ACCEPT, uploadQuestionImage } from '../lib/questionImages.js'
import CropAdjuster from './CropAdjuster.jsx'
import './CardImages.css'

function CardImages({ card, userId, onUpdate }) {
  const inputRef = useRef(null)
  const target = useRef(null)
  const [adjusting, setAdjusting] = useState(null)
  const images = cardImages(card)
  const busy = Boolean(card.imageUploading)
  const missing = card.missingVisuals ?? []
  const several = images.length > 1

  function pick(index) {
    target.current = index
    inputRef.current?.click()
  }

  async function upload(file) {
    if (!file) return
    const index = target.current
    onUpdate(() => ({ imageUploading: true, imageError: '' }))
    try {
      const path = await uploadQuestionImage(file, userId)
      onUpdate((current) => {
        const list = cardImages(current)
        const images =
          index === null
            ? [...list, { path }].slice(0, MAX_CARD_IMAGES)
            : list.map((image, i) => (i === index ? { path } : image))
        return { images, imageUploading: false }
      })
    } catch (err) {
      onUpdate(() => ({ imageUploading: false, imageError: err.message }))
    }
  }

  function remove(index) {
    onUpdate((current) => ({ images: cardImages(current).filter((_, i) => i !== index) }))
  }

  function saveCrop(index, image) {
    onUpdate((current) => ({
      images: cardImages(current).map((old, i) => (i === index ? image : old)),
    }))
    setAdjusting(null)
  }

  const name = (index) => (several ? `picture ${index + 1}` : 'the picture')

  return (
    <div className="card-image">
      <input
        ref={inputRef}
        type="file"
        accept={QUESTION_IMAGE_ACCEPT}
        hidden
        data-testid={`image-input-${card.id}`}
        onChange={(event) => {
          upload(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {images.length > 0 ? (
        <ul className="card-image-list">
          {images.map((image, index) => (
            <li key={`${image.path}-${index}`} className="card-image-item">
              <QuestionImage path={image.path} alt={imageAlt(image)} />
              {image.kind || image.source?.page ? (
                <p className="card-image-note">
                  {VISUAL_KINDS[image.kind] ?? 'Picture'}
                  {image.source?.page ? ` cropped from page ${image.source.page}` : ''}
                </p>
              ) : null}
              {image.review ? (
                <p className="card-image-warning" role="status">
                  {image.review}
                </p>
              ) : null}
              <div className="card-image-actions">
                <button
                  type="button"
                  className="pixel-btn pixel-btn--ghost"
                  disabled={busy}
                  onClick={() => setAdjusting(index)}
                  aria-label={several ? `Adjust crop of picture ${index + 1}` : undefined}
                >
                  Adjust crop
                </button>
                <button
                  type="button"
                  className="pixel-btn pixel-btn--ghost"
                  disabled={busy}
                  onClick={() => pick(index)}
                  aria-label={several ? `Replace picture ${index + 1}` : undefined}
                >
                  {several ? 'Replace' : 'Change picture'}
                </button>
                <button
                  type="button"
                  className="pixel-btn pixel-btn--ghost"
                  disabled={busy}
                  onClick={() => remove(index)}
                  aria-label={several ? `Remove picture ${index + 1}` : undefined}
                >
                  {several ? 'Remove' : 'Remove picture'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {missing.length > 0 ? (
        <div className="card-image-warning" role="status">
          {missing.map((visual, index) => (
            <p key={index}>
              This question needs the {(VISUAL_KINDS[visual.kind] ?? 'picture').toLowerCase()} from page{' '}
              {visual.page}, but it could not be cut out automatically. {visual.reason} Add it with Add
              picture.
            </p>
          ))}
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            onClick={() => onUpdate(() => ({ missingVisuals: [] }))}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="card-image-actions">
        {images.length < MAX_CARD_IMAGES ? (
          <button
            type="button"
            className="pixel-btn pixel-btn--ghost"
            disabled={busy}
            onClick={() => pick(null)}
          >
            {busy ? 'Uploading…' : images.length > 0 ? 'Add another picture' : 'Add picture'}
          </button>
        ) : null}
      </div>

      {card.imageError ? (
        <p className="form-error" role="alert">
          {card.imageError}
        </p>
      ) : null}

      {adjusting !== null && images[adjusting] ? (
        <CropAdjuster
          image={images[adjusting]}
          title={`Adjust the crop of ${name(adjusting)}`}
          userId={userId}
          onSave={(image) => saveCrop(adjusting, image)}
          onCancel={() => setAdjusting(null)}
        />
      ) : null}
    </div>
  )
}

export default CardImages
