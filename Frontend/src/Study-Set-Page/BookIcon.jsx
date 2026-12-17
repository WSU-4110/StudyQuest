const TOME = [
  '.ooooooooooooo..',
  'okcoGGhhhhhGGo..',
  'oGgoGccccccckooo',
  'okcohccccccckoso',
  'okcohc.....ckowo',
  'okcohc.....cGGGo',
  'okcohc.....cGogo',
  'okcohc.....cgggo',
  'okcohc.....ckoso',
  'okcohccccccckowo',
  'oGgoGcccccccGoso',
  'okcoggkkkkkggowo',
  '.oooooooooooowso',
  '..owswswrswswso.',
  '..oooooorooooo..',
  '........r.......',
]

const EMBLEM_X = 6
const EMBLEM_Y = 4

const FIXED_COLORS = {
  o: '#1a0f1e',
  w: '#f2e2b4',
  s: '#c4a468',
  r: '#e0405a',
  G: '#ffd95e',
  g: '#c98a12',
  e: '#fff3cf',
}

const COVERS = [
  {
    c: '#8f2436',
    k: '#5c1426',
    h: '#c24a52',
    x: '#ff9e48',
    emblem: ['..x..', '.xG..', '.xGx.', 'xGeGx', '.xGx.'],
  },
  {
    c: '#2b4a94',
    k: '#1a2d63',
    h: '#4f78cc',
    x: '#8ce4ff',
    emblem: ['..x..', '.xex.', 'xexxx', '.xxx.', '..x..'],
  },
  {
    c: '#256b48',
    k: '#15442f',
    h: '#46a06e',
    x: '#a8f0b4',
    emblem: ['x...x', 'x.x.x', '.xxx.', '..x..', '..x..'],
  },
  {
    c: '#8a5526',
    k: '#573214',
    h: '#bd8040',
    x: '#f2e8d0',
    emblem: ['.xxx.', 'xxxxx', 'xoxox', '.xxx.', '.x.x.'],
  },
  {
    c: '#5a3596',
    k: '#382064',
    h: '#8a62cc',
    x: '#ffd95e',
    emblem: ['..x..', '.xxx.', 'xxexx', '.xxx.', '..x..'],
  },
]

const runsOf = (rows) =>
  rows.flatMap((row, y) =>
    [...row.matchAll(/(.)\1*/g)]
      .filter((match) => match[1] !== '.')
      .map((match) => ({ x: match.index, y, width: match[0].length, key: match[1] })),
  )

const stampEmblem = (emblem) =>
  TOME.map((row, y) => {
    const stamp = emblem[y - EMBLEM_Y]
    if (!stamp) return row
    return row.slice(0, EMBLEM_X) + stamp.replaceAll('.', 'c') + row.slice(EMBLEM_X + stamp.length)
  })

const TOMES = COVERS.map(({ emblem, ...cover }) => ({
  colors: { ...FIXED_COLORS, ...cover },
  runs: runsOf(stampEmblem(emblem)),
}))

function BookIcon({ index = 0, scale = 3 }) {
  const { colors, runs } = TOMES[index % TOMES.length]

  return (
    <svg
      width={16 * scale}
      height={16 * scale}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {runs.map((run) => (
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
