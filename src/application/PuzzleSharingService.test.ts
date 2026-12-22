import { describe, expect, it, vi } from 'vitest'
import { PuzzleSharingService } from './PuzzleSharingService'

describe('PuzzleSharingService', () => {
  it('builds a canonical HashRouter URL under the configured base path', () => {
    const service = new PuzzleSharingService('/sudoku/', 'https://example.com', {
      clipboard: { writeText: vi.fn() },
    })

    expect(service.createUrl('G1-M-ABC')).toBe(
      'https://example.com/sudoku/#/play/G1-M-ABC',
    )
  })

  it('copies both code and URL when native sharing is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const service = new PuzzleSharingService('/', 'https://example.com', {
      clipboard: { writeText },
    })

    await expect(service.share('M-00001')).resolves.toBe('copied')
    expect(writeText).toHaveBeenCalledWith(
      'M-00001\nhttps://example.com/#/play/M-00001',
    )
  })

  it('uses the native share sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const service = new PuzzleSharingService('/', 'https://example.com', {
      clipboard: { writeText: vi.fn() },
      share,
    })

    await expect(service.share('G1-E-ABC')).resolves.toBe('shared')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({
      url: 'https://example.com/#/play/G1-E-ABC',
    }))
  })
})