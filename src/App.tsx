import { Component } from 'react'
import { Settings as SettingsIcon } from 'lucide-react'
import { HashRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { AppServices } from './application/AppServices'
import { DIFFICULTIES, type Difficulty } from './constants'
import { CatalogPage } from './features/catalog/CatalogPage'
import { GeneratedCatalogPage } from './features/catalog/GeneratedCatalogPage'
import { GamePage } from './features/game/GamePage'
import { LessonDetailPage } from './features/lessons/LessonDetailPage'
import { LessonsPage } from './features/lessons/LessonsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { PracticePage } from './features/practice/PracticePage'
import { TechniqueRegistry, type TechniqueId } from '@sudokufun/core/logic'
import styles from './App.module.css'

interface RouteAdapterProps { readonly services: AppServices }

function CatalogRoute({ services }: RouteAdapterProps) {
  const parameters = useParams()
  const difficulty = DIFFICULTIES.includes(parameters.difficulty as Difficulty) ? parameters.difficulty as Difficulty : 'entry'
  const page = Number(parameters.page ?? 1)
  return <CatalogPage difficulty={difficulty} page={Number.isInteger(page) ? page : 1} services={services}/>
}

function GameRoute({ services }: RouteAdapterProps) {
  const parameters = useParams()
  const navigate = useNavigate()
  const practiceTechniqueId = parameters.practiceTechniqueId as TechniqueId | undefined
  const validPracticeTechnique = practiceTechniqueId === undefined ||
    new TechniqueRegistry().getAll().some((item) => item.id === practiceTechniqueId)
  if (!validPracticeTechnique) return <Navigate replace to="/practice"/>
  const practicePage = Number(parameters.practicePage ?? 1)
  return <GamePage
    code={parameters.code ?? ''}
    navigate={navigate}
    practicePage={Number.isInteger(practicePage) ? practicePage : 1}
    practiceTechniqueId={practiceTechniqueId ?? null}
    services={services}
  />
}

function GeneratedCatalogRoute({ services }: RouteAdapterProps) {
  return <GeneratedCatalogPage navigate={useNavigate()} services={services}/>
}

function LessonRoute() {
  const parameters = useParams()
  const techniqueId = parameters.techniqueId as TechniqueId
  const exists = new TechniqueRegistry().getAll().some((item) => item.id === techniqueId)
  return exists ? <LessonDetailPage techniqueId={techniqueId}/> : <Navigate replace to="/lessons"/>
}

function PracticeRoute({ services }: RouteAdapterProps) {
  const parameters = useParams()
  const page = Number(parameters.page ?? 1)
  return <PracticePage
    page={Number.isInteger(page) ? page : 1}
    services={services}
    techniqueId={parameters.techniqueId === undefined
      ? null
      : parameters.techniqueId as TechniqueId}
  />
}

export default class App extends Component {
  private readonly services = new AppServices()

  public render() {
    return <HashRouter><div className={styles.app}><header className={styles.header}><Link className={styles.brand} to="/catalog/entry/1">Sudoku Fun</Link><nav className={styles.primaryNav} aria-label="Primary"><Link to="/catalog/entry/1">Puzzles</Link><Link to="/practice">Practice</Link><Link to="/generated">Generated</Link><Link to="/lessons">Lessons</Link><Link aria-label="Settings" className={styles.settingsLink} title="Settings" to="/settings"><SettingsIcon size={19}/></Link></nav><span className={styles.tagline}>A quiet place for sharp thinking.</span></header><main className={styles.main}><Routes><Route path="/catalog/:difficulty/:page" element={<CatalogRoute services={this.services}/>}/><Route path="/practice" element={<PracticeRoute services={this.services}/>}/><Route path="/practice/:techniqueId" element={<PracticeRoute services={this.services}/>}/><Route path="/practice/:techniqueId/:page" element={<PracticeRoute services={this.services}/>}/><Route path="/generated" element={<GeneratedCatalogRoute services={this.services}/>}/><Route path="/play/:code/practice/:practiceTechniqueId/:practicePage" element={<GameRoute services={this.services}/>}/><Route path="/play/:code" element={<GameRoute services={this.services}/>}/><Route path="/lessons" element={<LessonsPage/>}/><Route path="/lessons/:techniqueId" element={<LessonRoute/>}/><Route path="/settings" element={<SettingsPage settings={this.services.settings}/>}/><Route path="*" element={<Navigate replace to="/catalog/entry/1"/>}/></Routes></main></div></HashRouter>
  }
}
