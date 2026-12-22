import type { Difficulty } from '../src/constants.js'
import type { CatalogPuzzle } from '../src/data/catalogSchemas.js'

export interface CatalogValidationItem {
  readonly difficulty: Difficulty
  readonly puzzleIndex: number
  readonly puzzle: CatalogPuzzle
  readonly requireFeaturedTechnique: boolean
}

export interface CatalogValidationRequest {
  readonly requestId: number
  readonly items: readonly CatalogValidationItem[]
  readonly shutdown?: boolean
}

export interface CatalogValidationResponse {
  readonly requestId: number
  readonly validatedCount: number
  readonly error?: string
}