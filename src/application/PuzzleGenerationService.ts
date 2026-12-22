import { GENERATED, GENERATION, PRNG, type Difficulty } from '../constants'
import type { PuzzleDefinition } from '../domain/PuzzleDefinition'
import { GeneratedPuzzleRepository } from '../data/GeneratedPuzzleRepository'
import { GeneratedPuzzleCode } from './GeneratedPuzzleCode'
import {
  deserializeGeneratedPuzzle,
  type GeneratedPuzzleData,
  type PuzzleGenerationWorkerRequest,
  type PuzzleGenerationWorkerResponse,
} from './PuzzleGenerationProtocol'

type WorkerFactory = () => Worker
type SeedSource = () => bigint

export interface PuzzleGenerationOptions {
  readonly signal?: AbortSignal
  readonly onProgress?: (attempted: number) => void
}

export class PuzzleGenerationService {
  private readonly repository: GeneratedPuzzleRepository
  private readonly workerFactory: WorkerFactory
  private readonly seedSource: SeedSource
  private readonly hardwareConcurrency: number
  private nextRequestId = 1

  public constructor(
    repository = new GeneratedPuzzleRepository(),
    workerFactory: WorkerFactory = () => new Worker(
      new URL('../workers/puzzle-generation.worker.ts', import.meta.url),
      { type: 'module' },
    ),
    seedSource: SeedSource = () => PuzzleGenerationService.createRandomSeed(),
    hardwareConcurrency = navigator.hardwareConcurrency || 2,
  ) {
    this.repository = repository
    this.workerFactory = workerFactory
    this.seedSource = seedSource
    this.hardwareConcurrency = hardwareConcurrency
  }

  public async generate(
    difficulty: Difficulty,
    options: PuzzleGenerationOptions = {},
  ): Promise<PuzzleDefinition> {
    const workers = this.createWorkers()
    try {
      let attempted = 0
      let nextSeed = this.seedSource()
      while (attempted < GENERATION.maximumAttemptsPerPuzzle) {
        this.throwIfAborted(options.signal)
        let scheduled = 0
        const requests = workers.flatMap((worker) => {
          const remaining = GENERATION.maximumAttemptsPerPuzzle - attempted - scheduled
          if (remaining <= 0) return []
          const count = Math.min(GENERATED.workerBatchSize, remaining)
          const startingSeed = nextSeed + BigInt(scheduled)
          scheduled += count
          return [this.runBatch(worker, difficulty, startingSeed, count, options.signal)]
        })
        const responses = await Promise.all(requests)
        attempted += responses.reduce((total, response) => total + response.attempted, 0)
        options.onProgress?.(attempted)
        const accepted = responses
          .flatMap((response) => response.puzzles)
          .sort((first, second) => BigInt(first.seed) < BigInt(second.seed) ? -1 : 1)
        const generated = await this.saveFirstNew(accepted)
        if (generated !== undefined) return generated
        nextSeed += BigInt(scheduled)
      }
      throw new Error(`Unable to generate a ${difficulty} puzzle within the attempt limit.`)
    } finally {
      workers.forEach((worker) => worker.terminate())
    }
  }

  public async reconstruct(
    code: GeneratedPuzzleCode,
    signal?: AbortSignal,
  ): Promise<PuzzleDefinition> {
    const existing = await this.repository.getPuzzle(code.toString())
    if (existing !== undefined) return existing

    const worker = this.workerFactory()
    try {
      const response = await this.runBatch(worker, code.difficulty, code.seed, 1, signal)
      const data = response.puzzles.find((puzzle) => BigInt(puzzle.seed) === code.seed)
      if (data === undefined) {
        throw new Error('This generated puzzle code is invalid or uses an incompatible version.')
      }
      return this.repository.save(deserializeGeneratedPuzzle(data))
    } finally {
      worker.terminate()
    }
  }

  private createWorkers(): Worker[] {
    const count = Math.min(
      GENERATED.maximumWorkers,
      Math.max(1, this.hardwareConcurrency - 1),
    )
    return Array.from({ length: count }, () => this.workerFactory())
  }

  private async saveFirstNew(
    accepted: readonly GeneratedPuzzleData[],
  ): Promise<PuzzleDefinition | undefined> {
    for (const data of accepted) {
      const code = new GeneratedPuzzleCode(data.difficulty, BigInt(data.seed)).toString()
      if (await this.repository.getPuzzle(code) === undefined) {
        return this.repository.save(deserializeGeneratedPuzzle(data))
      }
    }
    return undefined
  }

  private runBatch(
    worker: Worker,
    difficulty: Difficulty,
    startingSeed: bigint,
    count: number,
    signal?: AbortSignal,
  ): Promise<PuzzleGenerationWorkerResponse> {
    this.throwIfAborted(signal)
    const request: PuzzleGenerationWorkerRequest = {
      requestId: this.nextRequestId,
      difficulty,
      startingSeed: startingSeed.toString(),
      count,
    }
    this.nextRequestId += 1

    return new Promise((resolve, reject) => {
      const cleanup = (): void => {
        worker.onmessage = null
        worker.onerror = null
        signal?.removeEventListener('abort', onAbort)
      }
      const onAbort = (): void => {
        cleanup()
        reject(this.createAbortError())
      }
      worker.onmessage = (event: MessageEvent<PuzzleGenerationWorkerResponse>): void => {
        if (event.data.requestId !== request.requestId) return
        cleanup()
        if (event.data.error !== undefined) reject(new Error(event.data.error))
        else resolve(event.data)
      }
      worker.onerror = (event): void => {
        cleanup()
        reject(new Error(event.message || 'Puzzle generation worker failed.'))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      worker.postMessage(request)
    })
  }

  private throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) throw this.createAbortError()
  }

  private createAbortError(): DOMException {
    return new DOMException('Puzzle generation was cancelled.', 'AbortError')
  }

  private static createRandomSeed(): bigint {
    const values = new BigUint64Array(1)
    crypto.getRandomValues(values)
    const maximumStart = PRNG.mask64 - BigInt(GENERATION.maximumAttemptsPerPuzzle)
    return values[0] % (maximumStart + GENERATION.seedIncrement)
  }
}