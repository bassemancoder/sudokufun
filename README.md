# Sudoku Fun

### [▶ Play in your browser](https://bassemancoder.github.io/sudokufun/)

A mobile-first Sudoku PWA built with React, TypeScript, and Vite. The application runs entirely in the browser, stores progress in IndexedDB, and loads a committed catalog of uniquely solvable puzzles.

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