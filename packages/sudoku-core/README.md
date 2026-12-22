# @sudokufun/core

Dependency-free TypeScript Sudoku models, exact solvers, logical techniques,
deterministic generation, and semantic hints. It runs in browsers and Node.js
without React, persistence, DOM, worker, or catalog dependencies.

## Install

Each [release](https://github.com/bassemancoder/sudokufun/releases) tagged `core-v<version>` attaches the package. It is not on the npm registry, so install it by URL:

```bash
npm install https://github.com/bassemancoder/sudokufun/releases/download/core-v<version>/sudokufun-core-<version>.tgz
```

The package is ESM only and includes its type declarations. Its API may still change before 1.0.

## Entrypoints

- `@sudokufun/core/model`: grids, topology, candidates, and conflict detection.
- `@sudokufun/core/solver`: Algorithm X and MRV exact solvers.
- `@sudokufun/core/logic`: logical solver, technique metadata, grading, and trace verification.
- `@sudokufun/core/strategies`: advanced strategy customization API.
- `@sudokufun/core/generator`: seeded generation and injectable profile policies.
- `@sudokufun/core/hints`: presentation-free semantic deductions.

## Examples

```ts
import { SudokuGrid } from '@sudokufun/core/model'
import { AlgorithmXSolver } from '@sudokufun/core/solver'

const grid = SudokuGrid.fromString(
	'530070000600195000098000060800060003400803001700020006060000280000419005000080079',
)
const result = new AlgorithmXSolver().solve(grid)
```

```ts
import { LogicalSolver } from '@sudokufun/core/logic'
import { SemanticHintService } from '@sudokufun/core/hints'

const trace = new LogicalSolver().solve(grid)
const hint = new SemanticHintService().getNextHint(grid)
```

```ts
import {
	DifficultyProfilePolicy,
	SeededRandom,
	SymmetricPuzzleGenerator,
} from '@sudokufun/core/generator'

const profile = new DifficultyProfilePolicy({
	medium: { minimumTierSteps: 3, minimumDistinctTierTechniques: 2 },
})
const generator = new SymmetricPuzzleGenerator({ difficultyProfilePolicy: profile })
const puzzle = generator.generateForSeed('medium', 42n)
const random = new SeededRandom(42n)
```

Seeded output may change when the package's generator algorithm receives a
versioned update. Technique IDs and semantic hint fields are the intended
stable integration contracts.