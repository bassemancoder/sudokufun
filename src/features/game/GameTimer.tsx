import { Component } from 'react'
import { DurationFormatter } from '../../application/DurationFormatter'
import type { GameController } from '../../application/GameController'
import { UI } from '../../constants'
import styles from './GamePage.module.css'

interface GameTimerProps {
  readonly controller: GameController
  readonly isComplete: boolean
  readonly resetVersion: number
}

interface GameTimerState {
  readonly elapsedMs: number
}

export class GameTimer extends Component<GameTimerProps, GameTimerState> {
  public state: GameTimerState = {
    elapsedMs: this.props.controller.getElapsedTimeMs(),
  }

  private readonly formatter = new DurationFormatter()
  private interval: number | null = null

  public componentDidMount(): void {
    this.updateInterval()
  }

  public componentDidUpdate(previousProps: GameTimerProps): void {
    if (
      previousProps.controller !== this.props.controller ||
      previousProps.isComplete !== this.props.isComplete ||
      previousProps.resetVersion !== this.props.resetVersion
    ) {
      this.setState({ elapsedMs: this.props.controller.getElapsedTimeMs() })
      this.updateInterval()
    }
  }

  public componentWillUnmount(): void {
    this.stopInterval()
  }

  public render() {
    return <span className={styles.timer} data-game-timer>{this.formatter.format(this.state.elapsedMs)}</span>
  }

  private updateInterval(): void {
    this.stopInterval()
    if (this.props.isComplete) return
    this.interval = window.setInterval(() => {
      this.setState({ elapsedMs: this.props.controller.getElapsedTimeMs() })
    }, UI.timerIntervalMs)
  }

  private stopInterval(): void {
    if (this.interval === null) return
    window.clearInterval(this.interval)
    this.interval = null
  }
}
