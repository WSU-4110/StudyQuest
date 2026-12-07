import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import { RedirectIfSignedIn, RequireAuth } from './components/RouteGuards.jsx'
import UiSounds from './components/UiSounds.jsx'
import AuthPage from './Auth-Page/App.jsx'
import ConfirmEmailPage from './Auth-Page/ConfirmEmailPage.jsx'
import ResetPasswordPage from './Auth-Page/ResetPasswordPage.jsx'
import { CONFIRM_EMAIL_PATH, RESET_PASSWORD_PATH } from './Auth-Page/authLinks.js'
import DashboardPage from './Dashboard-Page/DashboardPage.jsx'
import GamePage from './Game-Page/GamePage.jsx'
import HomePage from './Home-Page/HomePage.jsx'
import { StudySetProvider } from './Study-Set-Page/StudySetContext.jsx'
import CreateStudySetPage from './Study-Set-Page/CreateStudySetPage.jsx'
import StudySetDetailPage from './Study-Set-Page/StudySetDetailPage.jsx'
import StudySetLibraryPage from './Study-Set-Page/StudySetLibraryPage.jsx'
import PracticeQuizPage from './Practice-Quiz-Page/PracticeQuizPage.jsx'
import QuizResultsPage from './QuizResults-Page/results.jsx'
import './App.css'

function RedirectToStudySet() {
  const { id } = useParams()
  return <Navigate to={`/studysets/${id}`} replace />
}

function App() {
  return (
    <StudySetProvider>
      <div className="app-shell">
        <UiSounds />
        <Navbar />
        <main className="theme-purp">
        <Routes>
          <Route
            path="/"
            element={
              <RedirectIfSignedIn>
                <HomePage />
              </RedirectIfSignedIn>
            }
          />
          <Route
            path="/home"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route path="/studysets" element={<StudySetLibraryPage />} />
          <Route path="/create" element={<CreateStudySetPage />} />
          <Route path="/studysets/:id/edit" element={<CreateStudySetPage />} />
          <Route path="/studysets/:id" element={<StudySetDetailPage />} />
          <Route path="/studysets/:id/play" element={<RedirectToStudySet />} />
          <Route path="/studysets/:id/quiz" element={<PracticeQuizPage />} />
          <Route path="/quiz-results" element={<QuizResultsPage />} />
          <Route
            path="/studysets/:id/play/:modeId"
            element={<GamePage />}
          />
          <Route path="/login" element={<AuthPage />} />
          <Route path={CONFIRM_EMAIL_PATH} element={<ConfirmEmailPage />} />
          <Route path={RESET_PASSWORD_PATH} element={<ResetPasswordPage />} />
        </Routes>
        </main>
      </div>
    </StudySetProvider>
  )
}

export default App
