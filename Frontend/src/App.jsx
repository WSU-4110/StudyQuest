import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import { RedirectIfSignedIn, RequireAuth } from './components/RouteGuards.jsx'
import UiSounds from './components/UiSounds.jsx'
import AuthPage from './Auth-Page/App.jsx'
import DashboardPage from './Dashboard-Page/DashboardPage.jsx'
import GamePage from './Game-Page/GamePage.jsx'
import HomePage from './Home-Page/HomePage.jsx'
import { StudySetProvider } from './Study-Set-Page/StudySetContext.jsx'
import CreateStudySetPage from './Study-Set-Page/CreateStudySetPage.jsx'
import StudySetDetailPage from './Study-Set-Page/StudySetDetailPage.jsx'
import StudySetLibraryPage from './Study-Set-Page/StudySetLibraryPage.jsx'
import PracticeQuizPage from './Practice-Quiz-Page/PracticeQuizPage.jsx'
import QuizResultsPage from './QuizResults-Page/results.jsx'
import ShopPage from './Shop-Page/ShopPage.jsx'
import InventoryPage from './Inventory-Page/InventoryPage.jsx'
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
            path="/shop"
            element={
              <RequireAuth>
                <ShopPage />
              </RequireAuth>
            }
          />
          <Route
            path="/inventory"
            element={
              <RequireAuth>
                <InventoryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/studysets/:id/play/:modeId"
            element={<GamePage />}
          />
          <Route path="/login" element={<AuthPage />} />
        </Routes>
        </main>
      </div>
    </StudySetProvider>
  )
}

export default App
