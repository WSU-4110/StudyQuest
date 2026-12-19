import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import { PixelLoader, RedirectIfSignedIn, RequireAuth, RequireLogin } from './components/RouteGuards.jsx'
import AuthPage from './Auth-Page/App.jsx'
import { CONFIRM_EMAIL_PATH, RESET_PASSWORD_PATH } from './Auth-Page/authLinks.js'
import DashboardPage from './Dashboard-Page/DashboardPage.jsx'
import './Game-Page/GamePage.css'
import HomePage from './Home-Page/HomePage.jsx'
import { StudySetProvider } from './Study-Set-Page/StudySetContext.jsx'
import './Study-Set-Page/CreateStudySetPage.css'
import './Study-Set-Page/StudySetDetailPage.css'
import './Study-Set-Page/StudySetLibraryPage.css'
import './Discover-Page/Discover.css'
import './Practice-Quiz-Page/PracticeQuizPage.css'
import './Practice-Page/PracticePages.css'
import './Shop-Page/ShopPage.css'
import './QuizResults-Page/results.css'
import './Inventory-Page/InventoryPage.css'
import './Profile-Page/ProfilePage.css'
import './Profile-Page/ProfileHall.css'
import './Profile-Page/ProfileFrame.css'
import './Profile-Page/ProfileGothic.css'
import './Profile-Page/ProfileRoyal.css'
import './Profile-Page/ProfileNoob.css'
import './Profile-Page/ProfileCelestial.css'
import './Profile-Page/ProfileSakura.css'
import './Profile-Page/ProfileSea.css'
import './Profile-Page/ProfileForest.css'
import './Profile-Page/ProfileFrozen.css'
import './Profile-Page/ProfileApocalyptic.css'
import './Profile-Page/ProfileOmori.css'
import './Avatar-Page/AvatarPage.css'
import AvatarSetupRedirect from './components/AvatarSetupRedirect.jsx'
import './App.css'
import './style/SiteThemes.css'
import './style/SiteThemeShop.css'
import './style/SiteThemeRoyal.css'
import './style/SiteThemeNoob.css'
import './style/SiteThemeCelestial.css'
import './style/SiteThemeSakura.css'
import './style/SiteThemeSea.css'
import './style/SiteThemeForest.css'
import './style/SiteThemeFrozen.css'
import './style/SiteThemeApocalyptic.css'
import './style/SiteThemeOmori.css'
import './style/SiteCursors.css'
import { SiteTheme } from './lib/siteTheme.js'

// Most pages load the first time they're opened, which keeps the first
// download small. Their CSS is still imported above, up front and in the same
// order as before: all CSS is global and pages share rules, so a page's styles
// can't wait for its code.
const ConfirmEmailPage = lazy(() => import('./Auth-Page/ConfirmEmailPage.jsx'))
const ResetPasswordPage = lazy(() => import('./Auth-Page/ResetPasswordPage.jsx'))
const GamePage = lazy(() => import('./Game-Page/GamePage.jsx'))
const CreateStudySetPage = lazy(() => import('./Study-Set-Page/CreateStudySetPage.jsx'))
const StudySetDetailPage = lazy(() => import('./Study-Set-Page/StudySetDetailPage.jsx'))
const StudySetLibraryPage = lazy(() => import('./Study-Set-Page/StudySetLibraryPage.jsx'))
const DiscoverPage = lazy(() => import('./Discover-Page/DiscoverPage.jsx'))
const StudySetPreviewPage = lazy(() => import('./Discover-Page/StudySetPreviewPage.jsx'))
const PracticeQuizPage = lazy(() => import('./Practice-Quiz-Page/PracticeQuizPage.jsx'))
const FlashcardsPage = lazy(() => import('./Practice-Page/FlashcardsPage.jsx'))
const FreePracticePage = lazy(() => import('./Practice-Page/FreePracticePage.jsx'))
const MasteryPage = lazy(() => import('./Practice-Page/MasteryPage.jsx'))
const ShopPage = lazy(() => import('./Shop-Page/ShopPage.jsx'))
const ProfilePage = lazy(() => import('./Profile-Page/ProfilePage.jsx'))
const EditProfilePage = lazy(() => import('./Profile-Page/EditProfilePage.jsx'))
const AvatarPage = lazy(() => import('./Avatar-Page/AvatarPage.jsx'))

function RedirectToStudySet() {
  const { id } = useParams()
  return <Navigate to={`/studysets/${id}`} replace />
}

function App() {
  return (
    <StudySetProvider>
      <div className="app-shell">
        <SiteTheme />
        <AvatarSetupRedirect />
        <Navbar />
        <main className="theme-purp">
          <Suspense fallback={<PixelLoader />}>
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

              <Route
                path="/studysets"
                element={
                  <RequireLogin>
                    <StudySetLibraryPage />
                  </RequireLogin>
                }
              />

              <Route
                path="/discover"
                element={
                  <RequireAuth>
                    <DiscoverPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/discover/:id"
                element={
                  <RequireAuth>
                    <StudySetPreviewPage />
                  </RequireAuth>
                }
              />

              <Route
                path="/create"
                element={
                  <RequireLogin>
                    <CreateStudySetPage />
                  </RequireLogin>
                }
              />
              <Route path="/studysets/:id/edit" element={<CreateStudySetPage />} />
              <Route path="/studysets/:id" element={<StudySetDetailPage />} />
              <Route path="/studysets/:id/play" element={<RedirectToStudySet />} />
              <Route path="/studysets/:id/quiz" element={<PracticeQuizPage />} />
              <Route path="/studysets/:id/flashcards" element={<FlashcardsPage />} />
              <Route path="/studysets/:id/practice" element={<FreePracticePage />} />
              <Route path="/studysets/:id/mastery" element={<MasteryPage />} />
              {/* Results and Inventory are tabs on the profile now; the old
                  addresses still work. */}
              <Route
                path="/quiz-results"
                element={<Navigate to="/profile?tab=results" replace />}
              />

              <Route
                path="/shop"
                element={
                  <RequireLogin>
                    <ShopPage />
                  </RequireLogin>
                }
              />
              <Route
                path="/inventory"
                element={<Navigate to="/profile?tab=inventory" replace />}
              />
              <Route
                path="/avatar"
                element={
                  <RequireAuth>
                    <AvatarPage />
                  </RequireAuth>
                }
              />

              <Route
                path="/studysets/:id/play/:modeId"
                element={<GamePage />}
              />

              <Route
                path="/profile"
                element={
                  <RequireAuth>
                    <ProfilePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile/edit"
                element={
                  <RequireAuth>
                    <EditProfilePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/u/:username"
                element={
                  <RequireAuth>
                    <ProfilePage />
                  </RequireAuth>
                }
              />

              <Route path="/login" element={<AuthPage />} />
              <Route path={CONFIRM_EMAIL_PATH} element={<ConfirmEmailPage />} />
              <Route path={RESET_PASSWORD_PATH} element={<ResetPasswordPage />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </StudySetProvider>
  )
}

export default App