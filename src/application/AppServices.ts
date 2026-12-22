import { CatalogRepository } from '../data/CatalogRepository'
import { GeneratedPuzzleRepository } from '../data/GeneratedPuzzleRepository'
import { ProgressRepository } from '../data/ProgressRepository'
import { SettingsRepository } from '../data/SettingsRepository'
import { PuzzleGenerationService } from './PuzzleGenerationService'
import { PuzzleResolver } from './PuzzleResolver'
import { PuzzleSharingService } from './PuzzleSharingService'
import { PracticePuzzlePreparation } from './PracticePuzzlePreparation'

export class AppServices {
  public readonly catalog: CatalogRepository
  public readonly generated: GeneratedPuzzleRepository
  public readonly generation: PuzzleGenerationService
  public readonly progress: ProgressRepository
  public readonly settings: SettingsRepository
  public readonly puzzles: PuzzleResolver
  public readonly practicePreparation: PracticePuzzlePreparation
  public readonly sharing: PuzzleSharingService

  public constructor() {
    this.catalog = new CatalogRepository()
    this.generated = new GeneratedPuzzleRepository()
    this.generation = new PuzzleGenerationService(this.generated)
    this.progress = new ProgressRepository()
    this.settings = new SettingsRepository()
    this.puzzles = new PuzzleResolver(this.catalog, this.generation, this.settings)
    this.practicePreparation = new PracticePuzzlePreparation()
    this.sharing = new PuzzleSharingService()
  }
}