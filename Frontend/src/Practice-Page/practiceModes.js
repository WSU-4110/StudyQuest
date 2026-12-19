import flashcardsIcon from '../assets/practice/flashcards.svg'
import freePracticeIcon from '../assets/practice/free-practice.svg'
import masteryIcon from '../assets/practice/mastery.svg'
import practiceQuizIcon from '../assets/practice/practice-quiz.svg'

export const PRACTICE_MODES = [
  {
    id: 'practice-quiz',
    path: 'quiz',
    icon: practiceQuizIcon,
    name: 'Practice Quiz',
  },
  {
    id: 'flashcards',
    path: 'flashcards',
    icon: flashcardsIcon,
    name: 'Flashcards',
  },
  {
    id: 'mastery',
    path: 'mastery',
    icon: masteryIcon,
    name: 'Mastery',
  },
  {
    id: 'free-practice',
    path: 'practice',
    icon: freePracticeIcon,
    name: 'Free Practice',
  },
]
