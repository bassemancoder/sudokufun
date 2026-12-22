type VibrationTarget = Pick<Navigator, 'vibrate'>
type AudioContextConstructor = new () => AudioContext

const VIBRATION_ON_MS = 60
const VIBRATION_PAUSE_MS = 35
const VIBRATION_PATTERN = [VIBRATION_ON_MS, VIBRATION_PAUSE_MS, VIBRATION_ON_MS]
const BUZZ_DURATION_SECONDS = 0.13
const BUZZ_FREQUENCY_HZ = 110
const BUZZ_PEAK_GAIN = 0.035
const BUZZ_END_GAIN = 0.0001

export interface MistakeFeedbackOptions {
  readonly vibration: boolean
  readonly sound: boolean
}

export class MistakeFeedback {
  private audioContext: AudioContext | null = null
  private readonly vibrationTarget: VibrationTarget | null
  private readonly createAudioContext: () => AudioContext | null

  public constructor(
    vibrationTarget: VibrationTarget | null = getVibrationTarget(),
    createAudioContext: () => AudioContext | null = createBrowserAudioContext,
  ) {
    this.vibrationTarget = vibrationTarget
    this.createAudioContext = createAudioContext
  }

  public notify(options: MistakeFeedbackOptions): void {
    if (options.vibration) this.vibrate()
    if (options.sound) this.playBuzz()
  }

  private vibrate(): void {
    try {
      this.vibrationTarget?.vibrate(VIBRATION_PATTERN)
    } catch {
      // Feedback must never interrupt a move.
    }
  }

  private playBuzz(): void {
    try {
      if (this.audioContext === null || this.audioContext.state === 'closed') {
        this.audioContext = this.createAudioContext()
      }
      const context = this.audioContext
      if (context === null) return
      if (context.state === 'suspended') {
        void context.resume().then(() => this.startBuzz(context), () => undefined)
        return
      }
      this.startBuzz(context)
    } catch {
      // Feedback must never interrupt a move.
    }
  }

  private startBuzz(context: AudioContext): void {
    const startedAt = context.currentTime
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'square'
    oscillator.frequency.setValueAtTime(BUZZ_FREQUENCY_HZ, startedAt)
    gain.gain.setValueAtTime(BUZZ_PEAK_GAIN, startedAt)
    gain.gain.exponentialRampToValueAtTime(BUZZ_END_GAIN, startedAt + BUZZ_DURATION_SECONDS)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(startedAt)
    oscillator.stop(startedAt + BUZZ_DURATION_SECONDS)
  }
}

function getVibrationTarget(): VibrationTarget | null {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    ? navigator
    : null
}

function createBrowserAudioContext(): AudioContext | null {
  const audioGlobal = globalThis as typeof globalThis & {
    readonly webkitAudioContext?: AudioContextConstructor
  }
  const Context = audioGlobal.AudioContext ?? audioGlobal.webkitAudioContext
  return Context === undefined ? null : new Context()
}