import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GeneratedPuzzleDatabase } from '../data/GeneratedPuzzleDatabase'
import { GeneratedPuzzleRepository } from '../data/GeneratedPuzzleRepository'
import type {
  GeneratedPuzzleData,
  PuzzleGenerationWorkerRequest,
  PuzzleGenerationWorkerResponse,
} from './PuzzleGenerationProtocol'
import { PuzzleGenerationService } from './PuzzleGenerationService'
import { GeneratedPuzzleCode } from './GeneratedPuzzleCode'

const PUZZLE =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const database = new GeneratedPuzzleDatabase(`generation-service-${crypto.randomUUID()}`)
const repository = new GeneratedPuzzleRepository(database)

afterEach(async () => {
  await database.puzzles.clear()
})

describe('PuzzleGenerationService', () => {
  it('chooses the lowest accepted seed and reports completed attempts', async () => {
    const progress = vi.fn()
    const workers: FakeWorker[] = []
    const service = createService((request) => ({
      requestId: request.requestId,
      attempted: request.count,
      puzzles: [createData(BigInt(request.startingSeed) + 2n)],
    }), workers, 3)

    const puzzle = await service.generate('easy', { onProgress: progress })

    expect(puzzle.code).toBe(new GeneratedPuzzleCode('easy', 102n).toString())
    expect(progress).toHaveBeenCalledWith(8)
    expect(workers.every((worker) => worker.terminated)).toBe(true)
  })

  it('skips a generated code already stored on this device', async () => {
    const workers: FakeWorker[] = []
    const existingService = createService((request) => ({
      requestId: request.requestId,
      attempted: request.count,
      puzzles: [createData(102n)],
    }), workers, 2)
    await existingService.generate('easy')

    const service = createService((request) => ({
      requestId: request.requestId,
      attempted: request.count,
      puzzles: [createData(BigInt(request.startingSeed) === 100n ? 102n : 106n)],
    }), workers, 2)

    expect((await service.generate('easy')).code).toBe(
      new GeneratedPuzzleCode('easy', 106n).toString(),
    )
  })

  it('reconstructs and caches the exact accepted seed', async () => {
    const workers: FakeWorker[] = []
    const service = createService((request) => ({
      requestId: request.requestId,
      attempted: request.count,
      puzzles: [createData(BigInt(request.startingSeed))],
    }), workers, 2)
    const code = new GeneratedPuzzleCode('easy', 42n)

    const first = await service.reconstruct(code)
    const workerCount = workers.length
    const second = await service.reconstruct(code)

    expect(first.code).toBe(code.toString())
    expect(second.givens.toString()).toBe(PUZZLE)
    expect(workers).toHaveLength(workerCount)
  })

  it('terminates workers when generation is cancelled', async () => {
    const workers: FakeWorker[] = []
    const service = createService(() => null, workers, 2)
    const controller = new AbortController()

    const generation = service.generate('easy', { signal: controller.signal })
    controller.abort()

    await expect(generation).rejects.toMatchObject({ name: 'AbortError' })
    expect(workers.every((worker) => worker.terminated)).toBe(true)
  })
})

function createService(
  responder: (request: PuzzleGenerationWorkerRequest) => PuzzleGenerationWorkerResponse | null,
  workers: FakeWorker[],
  hardwareConcurrency: number,
): PuzzleGenerationService {
  return new PuzzleGenerationService(
    repository,
    () => {
      const worker = new FakeWorker(responder)
      workers.push(worker)
      return worker as unknown as Worker
    },
    () => 100n,
    hardwareConcurrency,
  )
}

function createData(seed: bigint): GeneratedPuzzleData {
  return {
    givens: PUZZLE,
    solution: SOLUTION,
    difficulty: 'easy',
    effortScore: 12,
    hardestTechniqueId: 'hidden-single',
    maximumChainDepth: 0,
    techniqueHistogram: { 'hidden-single': 1 },
    seed: seed.toString(),
  }
}

class FakeWorker {
  public onmessage: ((event: MessageEvent<PuzzleGenerationWorkerResponse>) => void) | null = null
  public onerror: ((event: ErrorEvent) => void) | null = null
  public terminated = false
  private readonly responder: (
    request: PuzzleGenerationWorkerRequest,
  ) => PuzzleGenerationWorkerResponse | null

  public constructor(
    responder: (request: PuzzleGenerationWorkerRequest) => PuzzleGenerationWorkerResponse | null,
  ) {
    this.responder = responder
  }

  public postMessage(request: PuzzleGenerationWorkerRequest): void {
    const response = this.responder(request)
    if (response !== null) {
      queueMicrotask(() => this.onmessage?.({ data: response } as MessageEvent))
    }
  }

  public terminate(): void {
    this.terminated = true
  }
}