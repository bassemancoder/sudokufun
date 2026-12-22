import { describe, expect, it } from 'vitest'
import { SUDOKU, type Difficulty } from '../../constants'
import { SudokuGrid } from '../SudokuGrid'
import { AlgorithmXSolver } from '../solver/AlgorithmXSolver'
import { MrvSolver } from '../solver/MrvSolver'
import { DifficultyProfilePolicy } from './DifficultyProfilePolicy'
import { SeededRandom } from './SeededRandom'
import { SolvedGridGenerator } from './SolvedGridGenerator'
import { SymmetricPuzzleGenerator } from './SymmetricPuzzleGenerator'

const RECONSTRUCTION_FIXTURES: readonly {
  readonly difficulty: Difficulty
  readonly seed: bigint
  readonly givens: string
  readonly solution: string
}[] = [
  { difficulty: 'entry', seed: 202_608_230_001n, givens: '005710000382650709071023600800030147014090530653040008007380460508061972000072300', solution: '465719823382654719971823654829536147714298536653147298297385461538461972146972385' },
  { difficulty: 'easy', seed: 1_202_608_230_001n, givens: '200090068008000040001008300060009005729000683100800070004500800010000700380070006', solution: '237491568658237941491658327863729415729145683145863279974516832516382794382974156' },
  { difficulty: 'medium', seed: 2_202_608_230_002n, givens: '000006500004150000200000340040600000500297003000003060025000001000029800007300000', solution: '879436512634152798251978346348615927516297483792843165925784631163529874487361259' },
  { difficulty: 'hard', seed: 3_202_608_230_033n, givens: '008405001000030054000070360200000109040903020309000005062050000890060000100308600', solution: '638425791971836254524179368286547139745913826319682475462751983893264517157398642' },
  { difficulty: 'expert', seed: 4_202_608_230_032n, givens: '800017002002500100003290080000043800200000001001980000030021500008006200100850007', solution: '865317942492568173713294685576143829289675431341982756637421598958736214124859367' },
  { difficulty: 'master', seed: 5_202_608_230_216n, givens: '500002000074050800000030010003090020708000905060070100050040000001020480000300009', solution: '516982374374156892892734516143695728728413965965278143259847631631529487487361259' },
  { difficulty: 'impossible', seed: 6_202_608_231_583n, givens: '720030005060000020000002403804009030000000000030800201302500000010000040500080072', solution: '729436185463158729185792463854219637291673854637845291372564918918327546546981372' },
]

const PROFILE_REQUIREMENTS = {
  medium: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
  hard: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
  expert: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
} as const

function createGenerator(): SymmetricPuzzleGenerator {
  return new SymmetricPuzzleGenerator({
    difficultyProfilePolicy: new DifficultyProfilePolicy(PROFILE_REQUIREMENTS),
  })
}

describe('deterministic generation foundation', () => {
  it('produces the same valid completed grid for the same seed', () => {
    const generator = new SolvedGridGenerator()
    const first = generator.generate(new SeededRandom(42n))
    const second = generator.generate(new SeededRandom(42n))

    expect(first.toString()).toBe(second.toString())
    expect(first.isComplete()).toBe(true)
    expect(first.hasConflicts()).toBe(false)
    expect(new AlgorithmXSolver().solve(first).status).toBe('unique')
    expect(first.getValues()).toHaveLength(SUDOKU.cellCount)
  })
})

describe('generated puzzle code version G1', () => {
  const generator = new SymmetricPuzzleGenerator()

  it.each(RECONSTRUCTION_FIXTURES)(
    'reconstructs the accepted $difficulty fixture',
    ({ difficulty, seed, givens, solution }) => {
      const puzzle = generator.generateForSeed(difficulty, seed)

      expect(puzzle?.givens.toString()).toBe(givens)
      expect(puzzle?.solution.toString()).toBe(solution)
    },
  )
})

describe('catalog multi-tier harvesting', () => {
  it('deterministically harvests multiple tiers from one clue-removal trajectory', () => {
    const generator = createGenerator()

    const first = generator.harvestForSeed(
      ['medium', 'hard', 'expert'],
      2_202_608_230_010n,
    )
    const second = generator.harvestForSeed(
      ['medium', 'hard', 'expert'],
      2_202_608_230_010n,
    )

    expect(first.map((puzzle) => ({
      difficulty: puzzle.difficulty,
      orbitOrdinal: puzzle.orbitOrdinal,
      givens: puzzle.givens.toString(),
    }))).toEqual([
      {
        difficulty: 'medium',
        orbitOrdinal: 33,
        givens: '000100030700009081080530900100070000490601078000090006009058040850700009040006000',
      },
    ])
    expect(second.map((puzzle) => puzzle.givens.toString())).toEqual(
      first.map((puzzle) => puzzle.givens.toString()),
    )
    first.forEach((puzzle) => {
      expect(new AlgorithmXSolver().solve(puzzle.givens).status).toBe('unique')
    })
    const medium = first.find((puzzle) => puzzle.difficulty === 'medium')
    expect(medium).toBeDefined()
    expect(new DifficultyProfilePolicy(PROFILE_REQUIREMENTS).getProfile(
      'medium',
      medium!.techniqueHistogram,
    )).toEqual({ tierStepCount: 4, distinctTierTechniqueCount: 2 })
  })

})

describe('varied catalog tier harvesting', () => {
  it.each([
    {
      difficulty: 'hard' as const,
      seed: 3_202_608_248_338n,
      orbitOrdinal: 40,
      givens: '200360408000050090360007005700000903020000050908000002600800027090070000502013009',
      tierStepCount: 4,
      distinctTierTechniqueCount: 3,
    },
    {
      difficulty: 'expert' as const,
      seed: 4_202_608_271_478n,
      orbitOrdinal: 36,
      givens: '040207610205000409001000000006049200100000005007560900000000500402000106058601020',
      tierStepCount: 3,
      distinctTierTechniqueCount: 2,
    },
  ])(
    'harvests a varied $difficulty trajectory deterministically',
    ({
      difficulty,
      seed,
      orbitOrdinal,
      givens,
      tierStepCount,
      distinctTierTechniqueCount,
    }) => {
      const generator = createGenerator()
      const first = generator.harvestForSeed([difficulty], seed)[0]
      const second = generator.harvestForSeed([difficulty], seed)[0]

      expect(first?.orbitOrdinal).toBe(orbitOrdinal)
      expect(first?.givens.toString()).toBe(givens)
      expect(second?.givens.toString()).toBe(givens)
      expect(new DifficultyProfilePolicy(PROFILE_REQUIREMENTS).getProfile(
        difficulty,
        first!.techniqueHistogram,
      )).toEqual({ tierStepCount, distinctTierTechniqueCount })
      expect(new AlgorithmXSolver().solve(first!.givens)).toMatchObject({
        status: 'unique',
        solution: first!.solution,
      })
    },
  )
})

describe('catalog harvesting infrastructure', () => {
  it('defers the independent MRV cross-check to final catalog validation', () => {
    const throwingMrv = {
      solve: () => { throw new Error('MRV must not run during catalog harvesting.') },
    } as unknown as MrvSolver
    const generator = new SymmetricPuzzleGenerator({ independentSolver: throwingMrv })

    expect(() => generator.harvestForSeed(['medium'], 2_202_608_230_010n)).not.toThrow()
  })

  it('creates deterministic unique transformations with rotational clue symmetry', () => {
    const generator = new SymmetricPuzzleGenerator()
    const source = {
      givens: SudokuGrid.fromString(
        '000100030700009081080530900100070000490621078000090006009058040850700009040006000',
      ),
      solution: SudokuGrid.fromString(
        '964182735735469281281537964126875493493621578578394126619258347852743619347916852',
      ),
    }

    const first = generator.transformCatalogPuzzle(source, 9_000n, 1)
    const second = generator.transformCatalogPuzzle(source, 9_000n, 1)

    expect(first).not.toBeNull()
    expect(second?.givens.toString()).toBe(first?.givens.toString())
    expect(first?.givens.toString()).not.toBe(source.givens.toString())
    expect(first?.solution.isComplete()).toBe(true)
    expect(new AlgorithmXSolver().solve(first!.givens)).toMatchObject({
      status: 'unique',
      solution: first!.solution,
    })
    const values = first!.givens.getValues()
    values.forEach((value, cellIndex) => {
      expect(value === SUDOKU.emptyCell).toBe(
        values[SUDOKU.cellCount - 1 - cellIndex] === SUDOKU.emptyCell,
      )
    })
  })
})