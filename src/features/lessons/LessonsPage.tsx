import { Component } from 'react'
import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  LessonRegistry,
  type LessonContent,
} from '../../domain/lessons/LessonRegistry'
import type { LessonSection } from '@sudokufun/core/logic'
import styles from './LessonsPage.module.css'

const SECTIONS: readonly (readonly [LessonSection, string])[] = [
  ['basic', 'Basic Methods'],
  ['intermediate', 'Intermediate Methods'],
  ['advanced', 'Advanced Methods'],
  ['expert', 'Expert Methods'],
  ['master', 'Master Methods'],
]

export class LessonsPage extends Component {
  private readonly registry = new LessonRegistry()

  public render() {
    return <section className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Sudoku library</p>
        <h1>Lessons</h1>
        <p>Learn each logical method through a concise rule and worked example.</p>
      </header>
      {SECTIONS.map(([section, title]) => this.renderSection(section, title))}
    </section>
  }

  private renderSection(section: LessonSection, title: string) {
    return <section className={styles.section} key={section}>
      <h2>{title}</h2>
      <div className={styles.lessonList}>
        {this.registry.getBySection(section).map((lesson) => this.renderLesson(lesson))}
      </div>
    </section>
  }

  private renderLesson(lesson: LessonContent) {
    const number = String(lesson.technique.lessonNumber).padStart(2, '0')
    return <Link className={styles.lesson} data-technique-id={lesson.technique.id} key={lesson.technique.id} to={`/lessons/${lesson.technique.id}`}>
      <span className={styles.number}>{number}</span>
      <span className={styles.lessonText}>
        <strong>{lesson.technique.name}</strong>
        <small>{lesson.summary}</small>
      </span>
      <ChevronRight aria-hidden="true" size={19}/>
    </Link>
  }
}
