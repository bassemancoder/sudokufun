import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import { extname, join, normalize } from 'node:path'

const SERVER = {
  defaultPort: 4_175,
  defaultBasePath: '/sudokufun/',
  distDirectory: join(process.cwd(), 'dist'),
  contentTypes: {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
  } as Readonly<Record<string, string>>,
} as const

class PagesPreviewServer {
  private readonly port = Number(process.env.PAGES_PREVIEW_PORT ?? SERVER.defaultPort)
  private readonly basePath = process.env.PAGES_BASE_PATH ?? SERVER.defaultBasePath

  public start(): void {
    createServer((request, response) => {
      void this.handle(request.url ?? '/', response)
    }).listen(this.port, '127.0.0.1', () => {
      console.log(`Pages preview: http://127.0.0.1:${this.port}${this.basePath}`)
    })
  }

  private async handle(requestUrl: string, response: ServerResponse): Promise<void> {
    const pathname = new URL(requestUrl, `http://127.0.0.1:${this.port}`).pathname
    if (!pathname.startsWith(this.basePath)) {
      this.sendNotFound(response)
      return
    }

    const relativePath = pathname.slice(this.basePath.length) || 'index.html'
    const normalizedPath = normalize(relativePath).replace(/^(\.\.[/\\])+/, '')
    const filePath = join(SERVER.distDirectory, normalizedPath)
    if (!await this.isFile(filePath)) {
      this.sendNotFound(response)
      return
    }

    response.statusCode = 200
    response.setHeader(
      'Content-Type',
      SERVER.contentTypes[extname(filePath)] ?? 'application/octet-stream',
    )
    createReadStream(filePath).pipe(response)
  }

  private async isFile(path: string): Promise<boolean> {
    try {
      return (await stat(path)).isFile()
    } catch {
      return false
    }
  }

  private sendNotFound(response: ServerResponse): void {
    response.statusCode = 404
    response.end('Not found')
  }
}

new PagesPreviewServer().start()