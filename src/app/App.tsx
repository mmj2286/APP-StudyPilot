import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import { TodayPage } from '../features/today/TodayPage'
import { PlanPage } from '../features/plan/PlanPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { StudyPage } from '../features/study/StudyPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { ReaderPage } from '../features/reader/ReaderPage'
import { SessionPage } from '../features/study/SessionPage'
import { ValidatePage } from '../features/study/ValidatePage'
import { CardsPage } from '../features/study/CardsPage'
import { ErrorsPage } from '../features/study/ErrorsPage'
import { GuidedPage } from '../features/today/GuidedPage'
import { HelpPage } from '../features/help/HelpPage'
import { LegisPage } from '../features/legis/LegisPage'
import { NormPage } from '../features/legis/NormPage'
import { DrillPage } from '../features/legis/DrillPage'
import { SmartPage } from '../features/study/SmartPage'
import { MasteryPage } from '../features/progress/MasteryPage'
import { ConfidencePage } from '../features/progress/ConfidencePage'
import { ConceptMapPage } from '../features/progress/ConceptMapPage'
import { ReadingProgressPage } from '../features/progress/ReadingProgressPage'
import { CalcListPage, CalcPage } from '../features/tools/CalcPage'
import { RipeamDetailPage, RipeamPage } from '../features/tools/RipeamPage'
import { DiagramDetailPage, DiagramsPage } from '../features/tools/DiagramsPage'
import { ExamHomePage } from '../features/exam/ExamHomePage'
import { ExamPage } from '../features/exam/ExamPage'
import { QuestionsPage } from '../features/exam/QuestionsPage'
import { QuestionTrainPage } from '../features/exam/QuestionTrainPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route path="plano" element={<PlanPage />} />
        <Route path="biblioteca" element={<LibraryPage />} />
        <Route path="estudar" element={<StudyPage />} />
        <Route path="estudar/sessao" element={<SessionPage />} />
        <Route path="estudar/validar" element={<ValidatePage />} />
        <Route path="estudar/cartoes" element={<CardsPage />} />
        <Route path="estudar/erros" element={<ErrorsPage />} />
        <Route path="estudar/inteligente" element={<SmartPage />} />
        <Route path="simulados" element={<ExamHomePage />} />
        <Route path="simulados/:id" element={<ExamPage />} />
        <Route path="questoes" element={<QuestionsPage />} />
        <Route path="questoes/treino" element={<QuestionTrainPage />} />
        <Route path="progresso/dominio" element={<MasteryPage />} />
        <Route path="progresso/confianca" element={<ConfidencePage />} />
        <Route path="progresso/mapa" element={<ConceptMapPage />} />
        <Route path="progresso/leitura" element={<ReadingProgressPage />} />
        <Route path="ferramentas/calculadora" element={<CalcListPage />} />
        <Route path="ferramentas/ripeam" element={<RipeamPage />} />
        <Route path="ferramentas/desenhos" element={<DiagramsPage />} />
        <Route path="ferramentas/desenhos/:id" element={<DiagramDetailPage />} />
        <Route path="ferramentas/ripeam/:id" element={<RipeamDetailPage />} />
        <Route path="ferramentas/calculadora/:id" element={<CalcPage />} />
        <Route path="legislacao" element={<LegisPage />} />
        <Route path="legislacao/treino" element={<DrillPage />} />
        <Route path="legislacao/:id" element={<NormPage />} />
        <Route path="hoje/sessao" element={<GuidedPage />} />
        <Route path="ajuda" element={<HelpPage />} />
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
