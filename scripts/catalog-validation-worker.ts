import { parentPort } from 'node:worker_threads'
import { CatalogPuzzleValidator } from './catalog-puzzle-validator.js'
import type {
  CatalogValidationRequest,
  CatalogValidationResponse,
} from './catalog-validation-protocol.js'

const validator = new CatalogPuzzleValidator()

parentPort?.on('message', (request: CatalogValidationRequest) => {
  if (request.shutdown) {
    parentPort?.close()
    return
  }
  let current = request.items[0]
  try {
    for (const item of request.items) {
      current = item
      validator.validateFull(
        item.puzzle,
        item.difficulty,
        item.requireFeaturedTechnique,
      )
    }
    parentPort?.postMessage({
      requestId: request.requestId,
      validatedCount: request.items.length,
    } satisfies CatalogValidationResponse)
  } catch (error) {
    const location = current === undefined
      ? 'unknown puzzle'
      : `${current.difficulty} puzzle ${current.puzzleIndex}`
    parentPort?.postMessage({
      requestId: request.requestId,
      validatedCount: 0,
      error: `${location}: ${error instanceof Error ? error.message : 'Validation failed.'}`,
    } satisfies CatalogValidationResponse)
  }
})