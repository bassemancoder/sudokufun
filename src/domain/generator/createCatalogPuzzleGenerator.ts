import { SymmetricPuzzleGenerator } from '@sudokufun/core/generator'
import { DifficultyProfilePolicy } from './DifficultyProfilePolicy'

export function createCatalogPuzzleGenerator(): SymmetricPuzzleGenerator {
  return new SymmetricPuzzleGenerator({
    difficultyProfilePolicy: new DifficultyProfilePolicy(),
  })
}