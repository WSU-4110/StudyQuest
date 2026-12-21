import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { questionImageUrl, uploadImageBlob } from '../lib/questionImages.js'
import { boxToRect, checkCrop, cropBlob, cropCanvas, inkRatio } from '../lib/visualCrops.js'

const WHOLE = [0, 0, 1000, 1000]
const STEP = 10
const MIN_SIZE = 15

const clamp = (n) => Math.min(1000, Math.max(0, n))

function boxFrom(a, b) {
  return [
    Math.min(a.y, b.y),
    Math.min(a.x, b.x),
    Math.max(a.y, b.y),
    Math.max(a.x, b.x),
  ].map((n) => Math.round(clamp(n)))
}

function moved(box, dy, dx) {
  const y = Math.max(-box[0], Math.min(1000 - box[2], dy))
  const x = Math.max(-box[1], Math.min(1000 - box[3], dx))
  return [box[0] + y, box[1] + x, box[2] + y, box[3] + x]
}

function resized(box, dy, dx) {
  return [
    box[0],
    box[1],
    clamp(Math.max(box[0] + MIN_SIZE, box[2] + dy)),
    clamp(Math.max(box[1] + MIN_SIZE, box[3] + dx)),
  ]
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load the page.'))
    image.src = src
  })
}

function CropAdjuster({ image, title, userId, onSave, onCancel }) {
  const titleId = useId()
  const hintId = useId()
  const areaRef = useRef(null)
  const drag = useRef(null)
  const sourcePath = image.source?.path ?? image.path
  const startBox = image.source?.box ?? WHOLE
  const [box, setBox] = useState(startBox)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const src = questionImageUrl(sourcePath)

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  function pointAt(event) {
    const rect = areaRef.current.getBoundingClientRect()
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * 1000),
      y: clamp(((event.clientY - rect.top) / rect.height) * 1000),
    }
  }

  function onPointerDown(event) {
    event.preventDefault()
    areaRef.current.setPointerCapture?.(event.pointerId)
    drag.current = pointAt(event)
  }

  function onPointerMove(event) {
    if (!drag.current) return
    const next = boxFrom(drag.current, pointAt(event))
    if (next[2] - next[0] >= MIN_SIZE && next[3] - next[1] >= MIN_SIZE) setBox(next)
  }

  function onPointerUp() {
    drag.current = null
  }

  function onKeyDown(event) {
    const arrows = {
      ArrowUp: [-STEP, 0],
      ArrowDown: [STEP, 0],
      ArrowLeft: [0, -STEP],
      ArrowRight: [0, STEP],
    }
    const step = arrows[event.key]
    if (!step) return
    event.preventDefault()
    setBox((current) =>
      event.shiftKey ? resized(current, ...step) : moved(current, ...step),
    )
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const page = await loadImage(src)
      const width = page.naturalWidth
      const height = page.naturalHeight
      const rect = boxToRect(box, width, height, 0)
      const crop = cropCanvas(page, rect)
      const pixels = crop.getContext('2d').getImageData(0, 0, crop.width, crop.height)
      const check = checkCrop({ rect, pageWidth: width, pageHeight: height, ink: inkRatio(pixels) })
      if (!check.ok) throw new Error(check.reason)
      const path = await uploadImageBlob(await cropBlob(crop), userId)
      const saved = { ...image, path, source: { ...image.source, path: sourcePath, box } }
      delete saved.review
      onSave(saved)
    } catch (err) {
      setError(err.message || 'Could not save the crop.')
      setSaving(false)
    }
  }

  const style = {
    top: `${box[0] / 10}%`,
    left: `${box[1] / 10}%`,
    height: `${(box[2] - box[0]) / 10}%`,
    width: `${(box[3] - box[1]) / 10}%`,
  }

  return createPortal(
    <div className="crop-backdrop">
      <div
        className="crop-dialog pixel-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
      >
        <h3 id={titleId}>{title}</h3>
        <p id={hintId} className="crop-hint">
          Drag across the page to choose what the picture shows. With the box selected, arrow
          keys move it and Shift with arrow keys resizes it.
        </p>
        <div
          ref={areaRef}
          className="crop-area"
          tabIndex={0}
          role="application"
          aria-label="Crop area"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          {src ? <img src={src} alt="The page the picture is cropped from" crossOrigin="anonymous" draggable={false} /> : null}
          <span className="crop-box" style={style} />
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="crop-actions">
          <button type="button" className="pixel-btn pixel-btn--ghost" onClick={() => setBox(WHOLE)} disabled={saving}>
            Whole page
          </button>
          <button type="button" className="pixel-btn pixel-btn--ghost" onClick={() => setBox(startBox)} disabled={saving}>
            Reset
          </button>
          <button type="button" className="pixel-btn pixel-btn--ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="pixel-btn" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save crop'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default CropAdjuster
