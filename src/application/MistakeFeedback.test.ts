import { describe, expect, it, vi } from 'vitest'
import { MistakeFeedback } from './MistakeFeedback'

describe('MistakeFeedback', () => {
  it('vibrates without playing sound when only vibration is enabled', () => {
    const vibrate = vi.fn(() => true)
    const createAudioContext = vi.fn(() => null)

    new MistakeFeedback({ vibrate }, createAudioContext).notify({
      vibration: true,
      sound: false,
    })

    expect(vibrate).toHaveBeenCalledWith([60, 35, 60])
    expect(createAudioContext).not.toHaveBeenCalled()
  })

  it('plays a short buzz without vibrating when only sound is enabled', () => {
    const vibrate = vi.fn(() => true)
    const start = vi.fn()
    const stop = vi.fn()
    const setFrequency = vi.fn()
    const setGain = vi.fn()
    const fadeGain = vi.fn()
    const context = {
      state: 'running',
      currentTime: 2,
      destination: {},
      createOscillator: () => ({
        type: 'sine',
        frequency: { setValueAtTime: setFrequency },
        connect: vi.fn(),
        start,
        stop,
      }),
      createGain: () => ({
        gain: {
          setValueAtTime: setGain,
          exponentialRampToValueAtTime: fadeGain,
        },
        connect: vi.fn(),
      }),
    } as unknown as AudioContext

    new MistakeFeedback({ vibrate }, () => context).notify({
      vibration: false,
      sound: true,
    })

    expect(vibrate).not.toHaveBeenCalled()
    expect(setFrequency).toHaveBeenCalledWith(110, 2)
    expect(setGain).toHaveBeenCalledWith(0.035, 2)
    expect(fadeGain).toHaveBeenCalledWith(0.0001, 2.13)
    expect(start).toHaveBeenCalledWith(2)
    expect(stop).toHaveBeenCalledWith(2.13)
  })
})