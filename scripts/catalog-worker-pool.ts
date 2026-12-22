import { Worker } from 'node:worker_threads'
import type {
  GeneratedPuzzleData,
  GenerationBatchRequest,
  GenerationBatchResponse,
} from './catalog-generation-worker.js'

export class CatalogWorkerPool {
  private readonly workers: readonly Worker[]

  public constructor(workerCount: number) {
    if (!Number.isInteger(workerCount) || workerCount < 1) {
      throw new Error('Catalog worker count must be a positive integer.')
    }
    this.workers = Array.from(
      { length: workerCount },
      () => new Worker(new URL('./catalog-generation-worker.ts', import.meta.url)),
    )
  }

  public async run(
    requests: readonly GenerationBatchRequest[],
  ): Promise<readonly GeneratedPuzzleData[]> {
    let nextRequestIndex = 0
    const results: GeneratedPuzzleData[] = []
    await Promise.all(this.workers.map(async (worker) => {
      while (nextRequestIndex < requests.length) {
        const request = requests[nextRequestIndex]
        nextRequestIndex += 1
        const response = await this.send(worker, request)
        results.push(...response.puzzles)
      }
    }))
    return results.sort(compareGeneratedPuzzleData)
  }

  public async close(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.terminate()))
  }

  private send(
    worker: Worker,
    request: GenerationBatchRequest,
  ): Promise<GenerationBatchResponse> {
    return new Promise((resolve, reject) => {
      const onError = (error: Error): void => {
        worker.removeListener('message', onMessage)
        reject(error)
      }
      const onMessage = (response: GenerationBatchResponse): void => {
        worker.removeListener('error', onError)
        if (response.error !== undefined) reject(new Error(response.error))
        else resolve(response)
      }
      worker.once('error', onError)
      worker.once('message', onMessage)
      worker.postMessage(request)
    })
  }
}

export function compareGeneratedPuzzleData(
  first: GeneratedPuzzleData,
  second: GeneratedPuzzleData,
): number {
  const seedComparison = compareBigInt(BigInt(first.seed), BigInt(second.seed))
  return seedComparison ||
    first.orbitOrdinal - second.orbitOrdinal ||
    first.difficulty.localeCompare(second.difficulty) ||
    first.givens.localeCompare(second.givens)
}

function compareBigInt(first: bigint, second: bigint): number {
  return first < second ? -1 : first > second ? 1 : 0
}
