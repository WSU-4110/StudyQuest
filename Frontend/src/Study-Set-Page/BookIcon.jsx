// A pixel-art book drawn `scale` screen pixels per art pixel. The cover colour
// changes with `index`, so neighbouring sets in a list get different books.

// o outline, w pages, s page edges, r ribbon; c cover, k cover shade, h cover highlight.
const BOOK = [
  '.oooooooooo...',
  'okkohhhhhhho..',
  'okkocccccckooo',
  'okkocwwwwwkowo',
  'okkocssssskoso',
  'okkocwwwwwkowo',
  'okkocccccckoso',
  'okkocccccckowo',
  'okkocccccckoso',
  'okkocccccckowo',
  'okkocccccckoso',
  'okkocccccckowo',
  'okkokkkkkkkoso',
  '.oooooooooowwo',
  '..owwwwwrwwwso',
  '..ooooooroooo.',
]

const FIXED_COLORS = { o: '#1f1a2e', w: '#f4efff', s: '#c3b8e6', r: '#ffd23f' }

const COVERS = [
  { c: '#d94a4a', k: '#9c2f3a', h: '#f07a6a' },
  { c: '#3a5bd9', k: '#263b9c', h: '#6f8cff' },
  { c: '#3fae6a', k: '#267a4a', h: '#6ee7a8' },
  { c: '#e8a93a', k: '#a8691f', h: '#ffd97a' },
  { c: '#8a6bc6', k: '#5b3f94', h: '#b89cf0' },
]

// Each row split into runs of one colour, drawn as one <rect> each.
const RUNS = BOOK.flatMap((row, y) =>
  [...row.matchAll(/(.)\1*/g)]
    .filter((match) => match[1] !== '.')
    .map((match) => ({ x: match.index, y, width: match[0].length, key: match[1] })),
)

function BookIcon({ index = 0, scale = 3 }) {
  const colors = { ...FIXED_COLORS, ...COVERS[index % COVERS.length] }

  return (
    <svg
      width={14 * scale}
      height={16 * scale}
      viewBox="0 0 14 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {RUNS.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height="1"
          fill={colors[run.key]}
        />
      ))}
    </svg>
  )
}

export default BookIcon
