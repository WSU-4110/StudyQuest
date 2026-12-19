import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let studySet = null

vi.mock('../../Auth-Page/AuthContext.jsx', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}))
vi.mock('../../Study-Set-Page/StudySetContext.jsx', () => ({
  useStudySet: () => ({ studySet, loading: false }),
}))
vi.mock('../../lib/supabaseClient.js', () => ({ supabase: null }))
vi.mock('../../services/rewards.js', () => ({
  awardRewards: vi.fn().mockResolvedValue({ xp: 0, level: 1, currency: 0 }),
  REWARD_AMOUNTS: { game: { xp: 0, currency: 0 } },
}))
vi.mock('../../lib/useMyAvatar.js', () => ({
  HIDDEN: {},
  default: () => ({ avatar: {}, equipped: {}, ready: true }),
}))
vi.mock('../../components/PixelAvatar.jsx', () => ({ default: () => null }))

import BossBattle from '../BossBattle.jsx'
import BossReport from '../BossReport.jsx'
import DifficultyPicker from '../DifficultyPicker.jsx'
import GamePage from '../GamePage.jsx'
import { bossBattle, DIFFICULTIES } from '../modes/bossBattle.js'
import { loadBest } from '../personalBests.js'
import { CORRECT_FEEDBACK_MS, WRONG_FEEDBACK_MS } from '../useGameSession.js'

const MESSAGE_MS = 1300
const CARD = { id: 0, type: 'true_false', prompt: 'Slimes are sticky.', answer: true }

function settingsFor(level) {
  const difficulty = DIFFICULTIES.find((entry) => entry.id === level)
  return { ...bossBattle.settings, ...difficulty.settings }
}

function renderBattle(level, overrides = {}) {
  const onFinish = vi.fn()
  render(
    <BossBattle
      questions={[CARD]}
      settings={{ ...settingsFor(level), ...overrides }}
      onFinish={onFinish}
      recordKey="u1:s1"
    />,
  )
  return onFinish
}

function textbox() {
  return document.querySelector('.battle-textbox')
}

function moveButton(name) {
  return screen.getByRole('button', { name: new RegExp(`^${name}`) })
}

function playMessages(onFinish) {
  for (let step = 0; step < 12 && !onFinish.mock.calls.length; step += 1) {
    act(() => vi.advanceTimersByTime(MESSAGE_MS))
  }
}

function playUntil(pattern) {
  for (let step = 0; step < 12 && !pattern.test(textbox().textContent); step += 1) {
    act(() => vi.advanceTimersByTime(MESSAGE_MS))
  }
}

function answerWith(move, choice) {
  fireEvent.click(moveButton(move))
  fireEvent.click(screen.getByRole('button', { name: choice }))
  act(() =>
    vi.advanceTimersByTime(choice === 'True' ? CORRECT_FEEDBACK_MS : WRONG_FEEDBACK_MS),
  )
}

beforeEach(() => {
  localStorage.clear()
  studySet = {
    id: 's1',
    title: 'Slime facts',
    cards: [{ type: 'true_false', question: 'Slimes are sticky.', answer: true }],
  }
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Boss Battle screens', () => {
  it('wins on Easy in one weak-point hit and records the fastest win', () => {
    vi.useFakeTimers()
    const onFinish = renderBattle('easy')

    expect(screen.getByRole('heading', { name: 'Pack your bag' })).toBeInTheDocument()
    expect(screen.getByText('Pick up to 3 items. Each works once.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    expect(textbox()).toHaveTextContent('The Dire Wolf blocks your path!')

    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    expect(textbox()).toHaveTextContent('Choose your move.')
    expect(screen.queryByText(/Next:/)).not.toBeInTheDocument()

    fireEvent.click(moveButton('Strike'))
    expect(screen.getByText('Weak point: attacks deal ×3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'True' }))

    act(() => vi.advanceTimersByTime(CORRECT_FEEDBACK_MS))
    playMessages(onFinish)

    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish.mock.calls[0][0]).toMatchObject({
      won: true,
      outcome: 'victory',
      difficulty: 'easy',
      turns: 1,
      newBest: true,
      bestNote: 'Fastest win on Easy: 1 turn. Beat it next time.',
      report: { difficultyName: 'Easy', bossName: 'Dire Wolf', turns: 1 },
    })
    expect(loadBest('boss-battle', 'u1:s1:easy')).toEqual({ turns: 1 })
  })

  it('limits the item picks to the difficulty and offers them in the fight', () => {
    vi.useFakeTimers()
    const onFinish = renderBattle('medium')

    expect(screen.getByText('Pick up to 2 items. Each works once.')).toBeInTheDocument()
    fireEvent.click(moveButton('Elixir'))
    fireEvent.click(moveButton('Shield Scroll'))
    expect(moveButton('Elixir')).toHaveAttribute('aria-pressed', 'true')
    expect(moveButton('Frost Bomb')).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Enter the lair' }))
    act(() => vi.advanceTimersByTime(MESSAGE_MS))

    expect(moveButton('Parry')).toHaveTextContent('2 left')
    expect(screen.getByRole('button', { name: 'Elixir ×1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Shield Scroll ×1' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Flee' }))
    expect(onFinish.mock.calls[0][0]).toMatchObject({
      won: false,
      outcome: 'defeat',
      difficulty: 'medium',
      turns: 0,
    })
    expect(onFinish.mock.calls[0][0].bestNote).toBeUndefined()
  })

  it('runs Hard on energy instead of move uses', () => {
    vi.useFakeTimers()
    renderBattle('hard')

    expect(screen.getByText('Pick up to 1 item. Each works once.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    expect(textbox()).toHaveTextContent('The Skull Tyrant blocks your path!')
    act(() => vi.advanceTimersByTime(MESSAGE_MS))

    expect(screen.getByRole('img', { name: 'Energy 3 of 6' })).toBeInTheDocument()
    expect(moveButton('Strike')).toHaveTextContent('Free')
    expect(moveButton('Power Slam')).toHaveTextContent('2 energy')
    expect(moveButton('Potion')).toBeEnabled()
  })
})

describe('Easy boss sprite', () => {
  it('loops the wolf’s idle sheet and plays the sheet for the attack it used', () => {
    vi.useFakeTimers()
    renderBattle('easy')
    const boss = () => screen.getByRole('img', { name: 'Dire Wolf' })

    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    expect(boss()).toHaveClass('is-wolf', 'sheet-idle')
    expect(boss().getAttribute('src')).toMatch(/wolf-idle/)

    fireEvent.click(moveButton('Strike'))
    fireEvent.click(screen.getByRole('button', { name: 'False' }))
    act(() => vi.advanceTimersByTime(WRONG_FEEDBACK_MS))

    for (let step = 0; step < 12 && !textbox().textContent.includes('Dire Wolf used'); step += 1) {
      act(() => vi.advanceTimersByTime(MESSAGE_MS))
    }
    const sheet = textbox().textContent.includes('Claw Swipe') ? /wolf-claw/ : /wolf-bite/
    expect(textbox()).toHaveTextContent(/Dire Wolf used (Bite|Claw Swipe)!/)
    expect(boss()).toHaveClass('sheet-attack')
    expect(boss()).not.toHaveClass('sheet-idle')
    expect(boss().getAttribute('src')).toMatch(sheet)

    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    expect(boss()).toHaveClass('sheet-idle')
    expect(boss().getAttribute('src')).toMatch(/wolf-idle/)
  })
})

describe('Hard boss sprite', () => {
  const boss = () => screen.getByRole('img', { name: 'Skull Tyrant' })
  const sheet = () => boss().getAttribute('src')

  function startFight(random, overrides) {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(random)
    const onFinish = renderBattle('hard', overrides)
    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    return onFinish
  }

  it('loops its idle sheet, recoils when hit and plays the sheet for the attack it used', () => {
    startFight(0.5)
    expect(boss()).toHaveClass('is-skull', 'sheet-idle')
    expect(sheet()).toMatch(/skull-idle/)

    answerWith('Strike', 'True')
    playUntil(/Skull Tyrant took/)
    expect(boss()).toHaveClass('sheet-once')
    expect(boss()).not.toHaveClass('hit')
    expect(sheet()).toMatch(/skull-hurt/)

    playUntil(/Skull Tyrant used/)
    expect(textbox()).toHaveTextContent('Skull Tyrant used Grave Thrust!')
    expect(boss()).toHaveClass('sheet-attack')
    expect(boss()).not.toHaveClass('lunge')
    expect(sheet()).toMatch(/skull-thrust/)

    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    expect(boss()).toHaveClass('sheet-idle')
    expect(sheet()).toMatch(/skull-idle/)
  })

  it('uses the slash sheet for its other normal attack', () => {
    startFight(0)
    answerWith('Strike', 'False')
    playUntil(/Skull Tyrant used/)
    expect(textbox()).toHaveTextContent('Skull Tyrant used Bone Cleave!')
    expect(sheet()).toMatch(/skull-attack/)
  })

  it('flares up when it turns furious and collapses when it is beaten', () => {
    const onFinish = startFight(0.5)

    answerWith('Strike', 'True')
    playUntil(/Skull Tyrant took/)
    expect(boss()).not.toHaveClass('enraged')
    playUntil(/is furious/)
    expect(boss()).toHaveClass('sheet-once', 'enraged')
    expect(sheet()).toMatch(/skull-enrage/)

    for (let round = 0; round < 5; round += 1) {
      playUntil(/Choose your move|was defeated/)
      if (textbox().textContent.includes('was defeated')) break
      answerWith('Strike', 'True')
    }
    expect(textbox()).toHaveTextContent('Skull Tyrant was defeated!')
    expect(boss()).toHaveClass('sheet-once')
    expect(boss()).not.toHaveClass('defeated')
    expect(sheet()).toMatch(/skull-defeat/)

    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish.mock.calls[0][0]).toMatchObject({ won: true })
    expect(sheet()).toMatch(/skull-defeat/)
  })

  it('holds its charged pose until it unleashes the big attack', () => {
    startFight(0.5)

    for (let round = 0; round < 4; round += 1) {
      answerWith('Strike', 'False')
      playUntil(/raises its blade|Choose your move/)
      if (textbox().textContent.includes('raises its blade')) break
    }
    expect(textbox()).toHaveTextContent(
      'Skull Tyrant raises its blade and gathers dark fire. Guard or Parry next turn!',
    )
    expect(boss()).toHaveClass('sheet-once')
    expect(sheet()).toMatch(/skull-charge\./)

    playUntil(/Choose your move/)
    expect(boss()).toHaveClass('sheet-loop', 'charging')
    expect(sheet()).toMatch(/skull-charging/)

    answerWith('Guard', 'True')
    playUntil(/raise your guard/)
    expect(textbox()).toHaveTextContent(/raise your guard/)
    expect(boss()).toHaveClass('sheet-loop')

    playUntil(/Skull Tyrant used/)
    expect(textbox()).toHaveTextContent('Skull Tyrant used Doom Cleaver!')
    expect(boss()).toHaveClass('sheet-attack')
    expect(boss()).not.toHaveClass('charging')
    expect(boss()).not.toHaveClass('stunned')
    expect(sheet()).toMatch(/skull-doom/)

    playUntil(/is stunned/)
    expect(boss()).toHaveClass('sheet-idle', 'stunned')
  })

  it.each([
    ['armor', /wraps itself in bone for 150 armor/, 'sheet-once', /skull-armor/],
    ['sticky', /used Soul Chain/, 'sheet-attack', /skull-bind/],
    ['toxic', /used Plague Breath/, 'sheet-attack', /skull-plague/],
  ])('plays its own sheet for the %s move', (special, text, sheetClass, source) => {
    startFight(0, { bossMoves: [special], specialChance: 1 })

    for (let round = 0; round < 3; round += 1) {
      answerWith('Strike', 'False')
      playUntil(new RegExp(`${text.source}|Choose your move`))
      if (text.test(textbox().textContent)) break
    }
    expect(textbox()).toHaveTextContent(text)
    expect(boss()).toHaveClass(sheetClass)
    expect(sheet()).toMatch(source)
  })

  it('plays the mending sheet when it regenerates', () => {
    startFight(0, { bossMoves: ['regenerate'], specialChance: 1 })

    answerWith('Strike', 'True')
    for (let round = 0; round < 3; round += 1) {
      playUntil(/regenerated|Choose your move/)
      if (textbox().textContent.includes('regenerated')) break
      answerWith('Strike', 'False')
    }
    expect(textbox()).toHaveTextContent(/Skull Tyrant regenerated \d+ HP\./)
    expect(boss()).toHaveClass('sheet-once', 'regen')
    expect(sheet()).toMatch(/skull-heal/)
  })

  it('keeps the slime lunge for bosses without a sheet', () => {
    vi.useFakeTimers()
    renderBattle('medium')
    const boss = () => screen.getByRole('img', { name: 'Slime King' })

    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    act(() => vi.advanceTimersByTime(MESSAGE_MS))
    fireEvent.click(moveButton('Strike'))
    fireEvent.click(screen.getByRole('button', { name: 'True' }))
    act(() => vi.advanceTimersByTime(CORRECT_FEEDBACK_MS))

    for (let step = 0; step < 12 && !textbox().textContent.includes('Slime King used'); step += 1) {
      act(() => vi.advanceTimersByTime(MESSAGE_MS))
    }
    expect(boss()).toHaveClass('lunge', 'is-slime')
    expect(boss().getAttribute('src')).toMatch(/boss-slime/)
  })
})

describe('Battle background', () => {
  it.each([
    ['easy', 'woods'],
    ['medium', 'cave'],
    ['hard', 'lava'],
  ])('fights the %s boss in the %s', (level, arena) => {
    renderBattle(level, { itemSlots: 0 })

    expect(document.querySelector('.battle-scene')).toHaveAttribute('data-arena', arena)
  })

  it('falls back to the cave for an unknown background', () => {
    renderBattle('medium', { arena: 'moon', itemSlots: 0 })

    expect(document.querySelector('.battle-scene')).toHaveAttribute('data-arena', 'cave')
  })
})

describe('Difficulty picker', () => {
  it('shows one short line per difficulty and reports the pick', () => {
    const onChange = vi.fn()
    render(<DifficultyPicker difficulties={DIFFICULTIES} value="medium" onChange={onChange} />)

    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(screen.getByRole('radio', { name: /Medium/ })).toBeChecked()
    expect(screen.getByText('Every mechanic')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Hard/ }))
    expect(onChange).toHaveBeenCalledWith('hard')
  })
})

describe('Battle report', () => {
  function ShowState() {
    return <p>State: {JSON.stringify(useLocation().state)}</p>
  }

  const result = {
    report: {
      turns: 1,
      difficultyName: 'Hard',
      bossName: 'Skull Tyrant',
      damage: [
        { id: 'strike', name: 'Strike', amount: 200 },
        { id: 'power-slam', name: 'Power Slam', amount: 100 },
      ],
      costly: [
        { id: 2, lost: 30, prompt: 'Capital of Peru?' },
        { id: 0, lost: 12, prompt: 'Slimes are sticky.' },
      ],
    },
  }

  it('shows damage by move and sends the costly misses to Free Practice', () => {
    render(
      <MemoryRouter initialEntries={['/results']}>
        <Routes>
          <Route path="/results" element={<BossReport result={result} studySetId="s1" />} />
          <Route path="/studysets/:id/practice" element={<ShowState />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('Hard · Skull Tyrant · 1 turn')).toBeInTheDocument()
    expect(screen.getByText('Power Slam')).toBeInTheDocument()
    expect(screen.getByText('−30 HP')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Practice these' }))
    expect(screen.getByText('State: {"only":[2,0]}')).toBeInTheDocument()
  })

  it('renders nothing without a report', () => {
    const { container } = render(<BossReport result={{}} studySetId="s1" />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Boss Battle on the game page', () => {
  function renderGame() {
    return render(
      <MemoryRouter initialEntries={['/studysets/s1/play/boss-battle']}>
        <Routes>
          <Route path="/studysets/:id/play/:modeId" element={<GamePage />} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('remembers the difficulty and plays it', async () => {
    const first = renderGame()
    expect(screen.getByRole('radio', { name: /Medium/ })).toBeChecked()

    fireEvent.click(screen.getByRole('radio', { name: /Hard/ }))
    first.unmount()

    renderGame()
    expect(screen.getByRole('radio', { name: /Hard/ })).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Pick up to 1 item. Each works once.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fight without items' }))
    fireEvent.click(screen.getByRole('button', { name: 'Flee' }))

    expect(await screen.findByRole('heading', { name: 'Battle report' })).toBeInTheDocument()
    expect(screen.getByText('Hard · Skull Tyrant · 0 turns')).toBeInTheDocument()
  })
})
