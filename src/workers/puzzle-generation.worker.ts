import { SymmetricPuzzleGenerator } from '@sudokufun/core/generator'
import {
  serializeGeneratedPuzzle,
  type PuzzleGenerationWorkerRequest,
  type PuzzleGenerationWorkerResponse,
} from '../application/PuzzleGenerationProtocol'

interface WorkerScope {
  onmessage: ((event: MessageEvent<PuzzleGenerationWorkerRequest>) => void) | null
  postMessage(message: PuzzleGenerationWorkerResponse): void
}

const workerScope = self as unknown as WorkerScope
const generator = new SymmetricPuzzleGenerator()

workerScope.onmessage = (event) => {
  const request = event.data
  try {
    const startingSeed = BigInt(request.startingSeed)
    const puzzles = []
    for (let offset = 0; offset < request.count; offset += 1) {
      const generated = generator.generateForSeed(
        request.difficulty,
        startingSeed + BigInt(offset),
      )
      if (generated !== null) puzzles.push(serializeGeneratedPuzzle(generated))
    }
    workerScope.postMessage({
      requestId: request.requestId,
      attempted: request.count,
      puzzles,
    })
  } catch (error) {
    workerScope.postMessage({
      requestId: request.requestId,
      attempted: 0,
      puzzles: [],
      error: error instanceof Error ? error.message : 'Puzzle generation failed.',
    })
  }
}