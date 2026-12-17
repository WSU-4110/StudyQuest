import { questionImageUrl } from '../lib/questionImages.js'
import './QuestionImage.css'

function QuestionImage({ path, className = '' }) {
  const src = questionImageUrl(path)
  if (!src) return null
  return (
    <img
      className={`question-image ${className}`.trim()}
      src={src}
      alt="Picture for this question"
      loading="lazy"
    />
  )
}

export default QuestionImage
