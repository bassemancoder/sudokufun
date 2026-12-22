# Sudoku Fun

### [▶ Play in your browser](https://bassemancoder.github.io/sudokufun/)

A mobile-first Sudoku PWA built with React, TypeScript, and Vite. The application runs entirely in the browser, stores progress in IndexedDB, and loads a committed catalog of uniquely solvable puzzles.

## Levels

The catalog has 10,000 puzzles in seven levels. Each has exactly one solution and can be solved by logic alone, without guessing. The level is set by the hardest technique a puzzle needs, not by how many numbers it starts with. You can also generate new puzzles at any level.

| Level | Puzzles | Starting numbers | What it takes |
| --- | ---: | ---: | --- |
| [Entry](https://bassemancoder.github.io/sudokufun/#/catalog/entry/1) | 2,000 | 45–46 | Only cells with a single possible number |
| [Easy](https://bassemancoder.github.io/sudokufun/#/catalog/easy/1) | 2,000 | 24–40 | Hidden Singles, sometimes Block Elimination |
| [Medium](https://bassemancoder.github.io/sudokufun/#/catalog/medium/1) | 2,250 | 24–36 | At least one Intermediate technique |
| [Hard](https://bassemancoder.github.io/sudokufun/#/catalog/hard/1) | 2,250 | 22–32 | At least one Advanced technique |
| [Expert](https://bassemancoder.github.io/sudokufun/#/catalog/expert/1) | 1,050 | 26–30 | At least one Expert technique |
| [Master](https://bassemancoder.github.io/sudokufun/#/catalog/master/1) | 300 | 24–29 | At least one Master technique |
| [Impossible](https://bassemancoder.github.io/sudokufun/#/catalog/impossible/1) | 150 | 24–28 | Master techniques, in longer and more demanding solutions |

## Techniques and strategies

The game teaches 44 techniques. Each links to its lesson, with the rule and a worked example on a board.

- **Hints:** the game can find the technique in your puzzle and explain it (39 techniques). The other 5 are lessons only.
- **Practice:** there is a set of puzzles that use the technique (29 techniques).

In the tables, a *candidate* is a number that could still go in a cell, a *house* is a row, column, or box, a *bivalue* cell has exactly two candidates, and a *conjugate* link means a number has only two possible places in a house.

### Basic (Entry and Easy)

| Technique | The idea | Hints | Practice |
| --- | --- | :---: | :---: |
| [Single Candidate](https://bassemancoder.github.io/sudokufun/#/lessons/naked-single) | A cell has only one legal candidate. | ✓ |  |
| [Hidden Single](https://bassemancoder.github.io/sudokufun/#/lessons/hidden-single) | A digit has only one possible cell in a house. | ✓ |  |
| [Block Elimination](https://bassemancoder.github.io/sudokufun/#/lessons/block-elimination) | A box and line restrict one another. | ✓ |  |

### Intermediate (Medium)

| Technique | The idea | Hints | Practice |
| --- | --- | :---: | :---: |
| [Naked Pair](https://bassemancoder.github.io/sudokufun/#/lessons/naked-pair) | Two cells contain the same two candidates. | ✓ | ✓ |
| [Hidden Pair](https://bassemancoder.github.io/sudokufun/#/lessons/hidden-pair) | Two digits occur in only the same two cells. | ✓ | ✓ |
| [Naked Triple](https://bassemancoder.github.io/sudokufun/#/lessons/naked-triple) | Three cells contain only three digits between them. | ✓ | ✓ |
| [Hidden Triple](https://bassemancoder.github.io/sudokufun/#/lessons/hidden-triple) | Three digits are limited to three cells. | ✓ | ✓ |
| [Naked Quad](https://bassemancoder.github.io/sudokufun/#/lessons/naked-quad) | Four cells contain only four digits between them. | ✓ | ✓ |
| [Hidden Quad](https://bassemancoder.github.io/sudokufun/#/lessons/hidden-quad) | Four digits are limited to four cells. | ✓ | ✓ |
| [X-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/x-wing) | A digit forms a rectangle across two rows or columns. | ✓ | ✓ |
| [Finned X-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/finned-x-wing) | An X-Wing has extra candidates confined to one box. | ✓ | ✓ |
| [Sashimi X-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/sashimi-x-wing) | A finned X-Wing is missing one core corner. | ✓ | ✓ |
| [XY-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/xy-wing) | A bivalue pivot links two bivalue wings. | ✓ | ✓ |
| [XYZ-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/xyz-wing) | A trivalue pivot links two bivalue wings. | ✓ | ✓ |
| [Skyscraper](https://bassemancoder.github.io/sudokufun/#/lessons/skyscraper) | Two conjugate strings share one base line. | ✓ | ✓ |
| [Two-String Kite](https://bassemancoder.github.io/sudokufun/#/lessons/two-string-kite) | A conjugate row and column connect through one box. | ✓ | ✓ |

### Advanced (Hard)

| Technique | The idea | Hints | Practice |
| --- | --- | :---: | :---: |
| [WXYZ-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/wxyz-wing) | Four cells contain four digits with one non-restricted candidate. | ✓ | ✓ |
| [Bivalue Universal Grave](https://bassemancoder.github.io/sudokufun/#/lessons/bivalue-universal-grave) | Every unsolved cell is bivalue except one BUG+1 pivot. | ✓ | ✓ |
| [Swordfish](https://bassemancoder.github.io/sudokufun/#/lessons/swordfish) | A digit forms a size-three fish. | ✓ | ✓ |
| [Finned Swordfish](https://bassemancoder.github.io/sudokufun/#/lessons/finned-swordfish) | A Swordfish has extra candidates confined to one box. | ✓ | ✓ |
| [Sashimi Swordfish](https://bassemancoder.github.io/sudokufun/#/lessons/sashimi-swordfish) | A finned Swordfish has a missing core candidate. | ✓ | ✓ |
| [Jellyfish](https://bassemancoder.github.io/sudokufun/#/lessons/jellyfish) | A digit forms a size-four fish. | ✓ | ✓ |
| [Unique Rectangle](https://bassemancoder.github.io/sudokufun/#/lessons/unique-rectangle) | Four cells threaten a two-solution rectangle. | ✓ | ✓ |
| [Tridagons](https://bassemancoder.github.io/sudokufun/#/lessons/tridagons) | Three digits repeat around an aligned multi-box pattern. | ✓ |  |
| [Dynamic Strong Chain](https://bassemancoder.github.io/sudokufun/#/lessons/dynamic-strong-chain) | Assumption branches trigger ordinary deductions dynamically. |  |  |
| [W-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/w-wing) | Two identical bivalue cells are linked by a conjugate digit. | ✓ | ✓ |
| [XY-Chain](https://bassemancoder.github.io/sudokufun/#/lessons/xy-chain) | A chain of bivalue cells alternates linked candidates. | ✓ | ✓ |
| [Hidden Unique Rectangle](https://bassemancoder.github.io/sudokufun/#/lessons/hidden-unique-rectangle) | Strong links reveal a hidden deadly rectangle. | ✓ | ✓ |
| [Finned Jellyfish](https://bassemancoder.github.io/sudokufun/#/lessons/finned-jellyfish) | A Jellyfish has extra candidates confined to one box. | ✓ | ✓ |
| [Sashimi Jellyfish](https://bassemancoder.github.io/sudokufun/#/lessons/sashimi-jellyfish) | A finned Jellyfish has an incomplete core. | ✓ | ✓ |
| [Simple Coloring](https://bassemancoder.github.io/sudokufun/#/lessons/simple-coloring) | One conjugate-link component alternates between two colors. | ✓ | ✓ |

### Expert

| Technique | The idea | Hints | Practice |
| --- | --- | :---: | :---: |
| [Grouped Chain](https://bassemancoder.github.io/sudokufun/#/lessons/grouped-chain) | Strong and weak links may use groups of candidates as nodes. | ✓ | ✓ |
| [Empty Rectangle](https://bassemancoder.github.io/sudokufun/#/lessons/empty-rectangle) | A box candidate pattern occupies one row and one column. | ✓ | ✓ |
| [Bidirectional Rectangle](https://bassemancoder.github.io/sudokufun/#/lessons/bidirectional-rectangle) | A rectangle supports implications in both directions. |  |  |
| [Cell Forcing Chains](https://bassemancoder.github.io/sudokufun/#/lessons/cell-forcing-chain) | Every candidate of one cell is considered as a branch. |  |  |
| [Unit Forcing Chains](https://bassemancoder.github.io/sudokufun/#/lessons/unit-forcing-chain) | Every position for one digit in a house is considered. |  |  |
| [Contradiction Forcing Chains](https://bassemancoder.github.io/sudokufun/#/lessons/contradiction-forcing-chain) | One state of a candidate leads to contradiction. |  |  |
| [Multi Coloring](https://bassemancoder.github.io/sudokufun/#/lessons/multi-coloring) | Several conjugate-link color clusters interact. | ✓ | ✓ |
| [Junior Exocet](https://bassemancoder.github.io/sudokufun/#/lessons/junior-exocet) | Two base cells project candidate digits through target cells. | ✓ |  |
| [Fireworks](https://bassemancoder.github.io/sudokufun/#/lessons/fireworks) | Three digits interact through row, column, and box spokes. | ✓ |  |

### Master

| Technique | The idea | Hints | Practice |
| --- | --- | :---: | :---: |
| [Sue de Coq](https://bassemancoder.github.io/sudokufun/#/lessons/sue-de-coq) | Two almost-locked sets intersect a line and box. | ✓ |  |
| [SK Loop](https://bassemancoder.github.io/sudokufun/#/lessons/sk-loop) | Four corner houses form a loop of locked candidate groups. | ✓ |  |
| [Almost Locked Set](https://bassemancoder.github.io/sudokufun/#/lessons/almost-locked-set) | N cells contain N+1 candidates. | ✓ |  |
| [ALS-XY-Wing](https://bassemancoder.github.io/sudokufun/#/lessons/als-xy-wing) | Three almost locked sets form a short RCC chain. | ✓ |  |

## Run locally

From Git Bash, WSL, macOS, or Linux:

```bash
./run.sh
```

The script stops a previous Sudoku Fun development instance, installs locked npm dependencies when needed, and starts Vite at `http://localhost:5173/`. It does not generate catalog data.

## Architecture

- `src/domain/`: Sudoku rules, exact solvers, logical techniques, game state, hints, and generation.
- `src/application/`: controllers and application services used by React.
- `src/data/`: catalog and IndexedDB repository classes.
- `src/features/`: class-based catalog, lessons, and game UI components.
- `scripts/`: catalog and deployment automation.
- `infra/`: Azure Bicep entry points and modules.
- `public/catalog/`: committed, read-only puzzle shards loaded by the SPA.

Reusable runtime values are centralized in `src/constants.ts`. Visual values remain in `src/styles/tokens.css`.

## Strategy source policy

Sudoku strategies are implemented only after their premises and conclusions are grounded in a recognized public reference such as HoDoKu, SudokuWiki, or an established open-source solver. `TechniqueSourceRegistry` records the reference and review status for each curriculum technique. Unreviewed techniques cannot enter normal solver order.

## Catalog workflow

Generate or resume the catalog, then validate it:

The committed catalog keeps the stable `catalog-v1` identity. Full generation replaces
`public/catalog` in place so puzzle progress remains attached across regenerations.

```bash
npm run catalog:generate
npm run catalog:validate
```

Generation resumes automatically, preserving completed tiers. It searches deterministic seed batches with up to four workers. Override the worker count when needed:

```bash
npm run catalog:generate -- --workers 1
npm run catalog:generate -- --workers 4
```

Every accepted puzzle has rotational clue symmetry, one solution under Algorithm X and an independent MRV solver, and a verified logical trace matching its declared tier.

## Quality checks

```bash
npm run lint
npm test
npm run test:e2e
npm run catalog:validate
npm run build
```

## Azure deployment

Sudoku Fun deploys to a dedicated Azure Static Web App behind a custom domain in an existing Azure DNS zone.

### Configure the target

Copy [infra/deploy.local.example.json](infra/deploy.local.example.json) to `infra/deploy.local.json` and fill in your own values. The file is gitignored, so your subscription, domain, and shared resource names stay out of the repository.

| Setting | Meaning |
| --- | --- |
| `subscriptionId` | Azure subscription that hosts the Static Web App |
| `customDomain` | Public host name, a subdomain of `dnsZoneName` |
| `dnsZoneName` | Existing Azure DNS zone |
| `dnsZoneResourceGroupName` | Resource group containing the DNS zone |
| `dnsZoneSubscriptionId` | Optional; defaults to `subscriptionId` |

Each setting can also be passed as a script parameter, such as `-SubscriptionId`, which takes precedence over the file.

### Azure resources

- Dedicated resource group: `rg-sudokufun-prod`
- Dedicated Free Static Web App: `swa-sudokufun-prod-*`
- Static Web App location: East US 2 (`eastus2`)
- Existing Azure DNS zone: the configured `dnsZoneName`
- DNS record managed by this deployment: the `customDomain` CNAME only

The dedicated SWA uses East US 2. Static assets are globally distributed by the service. Azure DNS zones report the service location `Global`; this is expected.

### Prerequisites

- PowerShell 7
- Azure CLI authenticated with `az login`
- Bicep available through `az bicep`
- Node.js 24 and npm
- Contributor access for the dedicated resource group deployment
- DNS Zone Contributor access to the DNS zone

The domain must already be delegated to the Azure DNS zone.

### Preview infrastructure changes

```powershell
pwsh ./scripts/deploy-azure.ps1 `
  -WhatIfOnly
```

The script verifies that Azure Static Web Apps supports East US 2 for the selected subscription. It stops without deploying if the location is unavailable.

### Provision and deploy

```powershell
pwsh ./scripts/deploy-azure.ps1
```

The script:

1. Selects the requested subscription and verifies East US 2 availability.
2. Confirms the existing Azure DNS zone.
3. Runs a Bicep what-if and provisions the dedicated resource group and Static Web App.
4. Creates the CNAME and waits for public DNS propagation.
5. Binds the custom domain and waits for the managed TLS certificate.
6. Installs dependencies, runs tests and catalog validation, and builds with `VITE_BASE_PATH=/`.
7. Retrieves the deployment token in memory, deploys `dist`, clears the token, and verifies both HTTPS endpoints.

For a faster repeat content deployment after infrastructure is stable:

```powershell
pwsh ./scripts/deploy-azure.ps1 `
  -SkipInstall `
  -SkipTests `
  -SkipWhatIf
```

If the custom domain already points somewhere else, deployment stops before replacing DNS. Use `-ReplaceDnsRecord` only after confirming the existing target can be safely replaced.

## GitHub Pages

Every push to `main` runs [the build workflow](.github/workflows/build.yml): it tests, lints, and builds the game with `/<repository>/` as its base path, then publishes it. A fork only needs **Settings > Pages > Source** set to **GitHub Actions**.

To preview that build locally:

```bash
VITE_BASE_PATH=/sudokufun/ npm run build
npm run preview:pages
```

## Sudoku core package

The solvers, puzzle generator, techniques, and hints are a standalone library in [packages/sudoku-core](packages/sudoku-core/README.md). The same workflow packages it, installs it in a separate project to test it, and keeps it as the `sudokufun-core` artifact of each run. Run `npm run core:pack` to do the same locally.

To release a version, set it in `packages/sudoku-core/package.json`, then push a matching tag:

```bash
git tag core-v0.1.0
git push origin core-v0.1.0
```

## License

Sudoku Fun is available under the [MIT License](LICENSE).