import katex from 'katex'
import 'katex/dist/katex.min.css'
import { splitMath } from '../lib/mathMarkup.js'

// KaTeX's default trust setting blocks links and scripts, which matters
// because sets from other players are shown too.
function renderLatex(latex) {
  return katex.renderToString(latex, {
    throwOnError: false,
    strict: 'ignore',
    output: 'htmlAndMathml',
  })
}

// Card text with any \( \) parts drawn as formatted math.
function MathText({ text }) {
  const parts = splitMath(text)
  if (!parts.some((part) => part.type === 'math')) return String(text ?? '')

  return (
    <span className="math-text">
      {parts.map((part, index) =>
        part.type === 'math' ? (
          <span
            key={index}
            className="math-inline"
            dangerouslySetInnerHTML={{ __html: renderLatex(part.value) }}
          />
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </span>
  )
}

export default MathText
