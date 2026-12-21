import { cardImages, imageAlt } from '../lib/cardImages.js'
import QuestionImage from './QuestionImage.jsx'

function QuestionImages({ item, className = '' }) {
  const images = cardImages(item)
  if (images.length === 0) return null
  if (images.length === 1) {
    return <QuestionImage path={images[0].path} alt={imageAlt(images[0])} className={className} />
  }
  return (
    <div className={`question-images ${className}`.trim()}>
      {images.map((image) => (
        <QuestionImage key={image.path} path={image.path} alt={imageAlt(image)} />
      ))}
    </div>
  )
}

export default QuestionImages
