import { TIME } from '../constants'

export class DurationFormatter {
  public format(milliseconds: number): string {
    const totalSeconds = Math.floor(milliseconds / TIME.millisecondsPerSecond)
    const secondsPerHour = TIME.secondsPerMinute * TIME.minutesPerHour
    const hours = Math.floor(totalSeconds / secondsPerHour)
    const minutes = Math.floor((totalSeconds % secondsPerHour) / TIME.secondsPerMinute)
    const seconds = totalSeconds % TIME.secondsPerMinute
    const minuteSeconds = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    return hours > 0 ? `${hours}:${minuteSeconds}` : minuteSeconds
  }
}