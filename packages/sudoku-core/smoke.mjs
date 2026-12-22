import { SudokuGrid } from '@sudokufun/core/model'
import { AlgorithmXSolver } from '@sudokufun/core/solver'
import { LogicalSolver } from '@sudokufun/core/logic'
import { SeededRandom, SolvedGridGenerator } from '@sudokufun/core/generator'
import { SemanticHintService } from '@sudokufun/core/hints'

const puzzle = SudokuGrid.fromString(
  '005710000382650709071023600800030147014090530653040008007380460508061972000072300',
)
const result = new AlgorithmXSolver().solve(puzzle)
if (result.status !== 'unique' || !result.solution?.isComplete()) {
  throw new Error('Core package smoke solve failed.')
}
if (!new LogicalSolver().solve(puzzle).solved) {
  throw new Error('Core package logical solve failed.')
}
const hint = new SemanticHintService().getNextHint(puzzle)
if (hint === null || 'explanation' in hint || 'technique' in hint) {
  throw new Error('Core package semantic hint contract failed.')
}
const generated = new SolvedGridGenerator().generate(new SeededRandom(42n))
if (!generated.isComplete() || generated.hasConflicts()) {
  throw new Error('Core package seeded generation failed.')
}
console.log('Core package Node ESM smoke test passed.')