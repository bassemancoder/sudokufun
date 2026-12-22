import { Component } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LessonRegistry } from '../../domain/lessons/LessonRegistry'
import type { TechniqueId } from '@sudokufun/core/logic'
import { TechniqueSourceRegistry } from '../../domain/logic/TechniqueSourceRegistry'
import { LessonExampleBoard } from './LessonExampleBoard'
import styles from './LessonsPage.module.css'

interface LessonDetailPageProps {
  readonly techniqueId: TechniqueId
}

export class LessonDetailPage extends Component<LessonDetailPageProps> {
  private readonly registry = new LessonRegistry()
  private readonly sources = new TechniqueSourceRegistry()

  public render() {
    const lesson = this.registry.get(this.props.techniqueId)
    const source = this.sources.get(this.props.techniqueId)
    const number = String(lesson.technique.lessonNumber).padStart(2, '0')
    return <article className={styles.detail}>
      <Link className={styles.back} to="/lessons"><ArrowLeft size={18}/> Lessons</Link>
      <header className={styles.detailHeader}>
        <span className={styles.number}>{number}</span>
        <div>
          <p className={styles.eyebrow}>{lesson.technique.difficulty} method</p>
          <h1>{lesson.technique.name}</h1>
          <p>{lesson.summary}</p>
        </div>
      </header>
      <section className={styles.explanation}>
        <h2>The rule</h2>
        <p>{lesson.rule}</p>
      </section>
      <section className={styles.example}>
        <div>
          <p className={styles.eyebrow}>Worked example</p>
          <h2>Follow the candidates</h2>
        </div>
        <p>{lesson.example}</p>
        <LessonExampleBoard example={lesson.visual}/>
      </section>
      <section className={styles.remember}>
        <h2>Remember</h2>
        <p>Apply the method only when every premise is visible in the current candidate grid. A valid deduction never depends on guessing.</p>
      </section>
      <p className={styles.source}>Definition reference: <a href={source.url} rel="noreferrer" target="_blank">{source.title}</a>{source.status === 'pending-review' ? ' — implementation pending formal fixture review.' : ''}</p>
    </article>
  }
}
