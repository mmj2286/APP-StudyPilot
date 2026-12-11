import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import { TodayPage } from '../features/today/TodayPage'
import { PlanPage } from '../features/plan/PlanPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { StudyPage } from '../features/study/StudyPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { ReaderPage } from '../features/reader/ReaderPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route path="plano" element={<PlanPage />} />
        <Route path="biblioteca" element={<LibraryPage />} />
        <Route path="estudar" element={<StudyPage />} />
        <Route path="progresso" element={<ProgressPage />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="resumo/:id" element={<ReaderPage />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}
