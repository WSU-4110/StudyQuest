import katex from 'katex'
import 'katex/dist/katex.min.css'
import { splitMath } from '../lib/mathMarkup.js'
import './MathText.css'

// KaTeX's default trust setting blocks links and scripts, which matters
// because sets from other players are shown too.
function renderLatex(latex, displayMode) {
  try {
    return katex.renderToString(latex, {
      throwOnError: true,
      strict: 'ignore',
      output: 'htmlAndMathml',
      displayMode,
    })
  } catch {
    return null
  }
}

function MathPart({ part }) {
  const html = renderLatex(part.value, Boolean(part.display))
  if (html === null) return <span className="math-source">{part.value}</span>
  return (
    <span
      className={part.display ? 'math-display' : 'math-inline'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

// Card text with any \( \) or \[ \] parts drawn as formatted math.
function MathText({ text }) {
  const parts = splitMath(text)
  if (!parts.some((part) => part.type === 'math')) return String(text ?? '')

  return (
    <span className="math-text">
      {parts.map((part, index) =>
        part.type === 'math' ? (
          <MathPart key={index} part={part} />
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </span>
  )
}

export default MathText
