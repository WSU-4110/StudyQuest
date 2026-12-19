import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import ResultsScreen from '../ResultsScreen.jsx'

const RESULT = { outcome: 'victory', score: 100, answered: 2, correct: 2, missed: [] }
const MODE = { scoreLabel: 'points' }

function renderResults(earned) {
  render(
    <MemoryRouter>
      <ResultsScreen
        result={RESULT}
        mode={MODE}
        reward={{ status: 'saved', earned, xp: 9040, level: 19, currency: 420 }}
        studySetId="s1"
        onPlayAgain={() => {}}
      />
    </MemoryRouter>,
  )
}

afterEach(cleanup)

describe('Rewards on the results screen', () => {
  it('shows what was awarded and how much came from each bonus', () => {
    renderResults({ xp: 106, xpBonus: 6, streakDays: 4, currency: 20, coinBonus: 5 })

    expect(screen.getByText('+106 XP')).toBeInTheDocument()
    expect(screen.getByText('Includes +6 XP from your 4-day streak')).toBeInTheDocument()
    expect(screen.getByText('+20 Coins')).toBeInTheDocument()
    expect(screen.getByText('Includes +5 coins from your level bonus')).toBeInTheDocument()
  })

  it('says nothing about bonuses when there are none', () => {
    renderResults({ xp: 100, xpBonus: 0, streakDays: 1, currency: 15, coinBonus: 0 })

    expect(screen.getByText('+15 Coins')).toBeInTheDocument()
    expect(screen.queryByText(/-day streak/)).toBeNull()
    expect(screen.queryByText(/level bonus/)).toBeNull()
  })
})
