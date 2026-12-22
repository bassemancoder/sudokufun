export type PuzzleShareResult = 'shared' | 'copied' | 'cancelled'

interface SharingNavigator {
  readonly clipboard: Pick<Clipboard, 'writeText'>
  readonly share?: (data: ShareData) => Promise<void>
}

export class PuzzleSharingService {
  private readonly baseUrl: string
  private readonly origin: string
  private readonly navigatorApi: SharingNavigator

  public constructor(
    baseUrl = import.meta.env.BASE_URL,
    origin = window.location.origin,
    navigatorApi: SharingNavigator = navigator,
  ) {
    this.baseUrl = baseUrl
    this.origin = origin
    this.navigatorApi = navigatorApi
  }

  public async share(code: string): Promise<PuzzleShareResult> {
    const url = this.createUrl(code)
    if (this.navigatorApi.share !== undefined) {
      try {
        await this.navigatorApi.share({
          title: 'Sudoku Fun',
          text: `Sudoku puzzle ${code}`,
          url,
        })
        return 'shared'
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      }
    }

    await this.navigatorApi.clipboard.writeText(`${code}\n${url}`)
    return 'copied'
  }

  public createUrl(code: string): string {
    const root = new URL(this.baseUrl, this.origin)
    return `${root.toString()}#/play/${encodeURIComponent(code)}`
  }
}