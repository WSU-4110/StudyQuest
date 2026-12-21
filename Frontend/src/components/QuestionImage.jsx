import { questionImageUrl } from '../lib/questionImages.js'
import './QuestionImage.css'

function QuestionImage({ path, alt = 'Picture for this question', className = '' }) {
  const src = questionImageUrl(path)
  if (!src) return null
  return (
    <img
      className={`question-image ${className}`.trim()}
      src={src}
      alt={alt}
      loading="lazy"
    />
  )
}

export default QuestionImage
